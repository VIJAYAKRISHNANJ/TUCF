import {
  BadGatewayException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

/** The fields TUCF reads from one Adzuna job. Adzuna sends more; we ignore them. */
export type AdzunaJob = {
  id?: string;
  title?: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
  redirect_url?: string;
  created?: string;
};

export type AdzunaResponse = {
  results?: AdzunaJob[];
  count?: number;
};

export type AdzunaSearchResult = {
  results: AdzunaJob[];
  total: number;
  perPage: number;
  /** True when the city filter found nothing and we searched all of the country instead. */
  usedFallbackWithoutWhere: boolean;
};

@Injectable()
export class AdzunaService {
  private readonly logger = new Logger(AdzunaService.name);
  private readonly baseUrl = 'https://api.adzuna.com/v1/api/jobs';
  readonly country: string;
  readonly perPage: number;
  readonly timeoutMs: number;

  constructor(private readonly config: ConfigService) {
    this.country = (this.config.get<string>('ADZUNA_COUNTRY') ?? 'in')
      .trim()
      .toLowerCase();
    this.perPage = this.numberSetting('ADZUNA_RESULTS_PER_PAGE', 10, 1, 50);
    this.timeoutMs = this.numberSetting('ADZUNA_TIMEOUT_MS', 10_000, 1, 60_000);
  }

  async searchJobs(
    query: string,
    location: string,
    page = 1,
  ): Promise<AdzunaSearchResult> {
    const first = await this.fetchPage(query, page, location);
    const firstResults = first.results ?? [];

    if (firstResults.length > 0 || !location.trim()) {
      return this.toResult(first, false);
    }

    // The city filter found nothing: try the whole country once.
    this.logger.warn(
      `No results in the chosen city (page ${page}); retrying without location`,
    );
    const fallback = await this.fetchPage(query, page);
    return this.toResult(fallback, true);
  }

  private toResult(
    data: AdzunaResponse,
    usedFallbackWithoutWhere: boolean,
  ): AdzunaSearchResult {
    const results = Array.isArray(data.results) ? data.results : [];
    const total =
      typeof data.count === 'number' && Number.isFinite(data.count)
        ? data.count
        : results.length;
    return { results, total, perPage: this.perPage, usedFallbackWithoutWhere };
  }

  private credentials() {
    const appId = this.config.get<string>('ADZUNA_APP_ID');
    const appKey = this.config.get<string>('ADZUNA_API_KEY');
    if (!appId || !appKey) {
      this.logger.error('ADZUNA_APP_ID or ADZUNA_API_KEY is not set');
      throw new ServiceUnavailableException(
        'Job search is not configured on this server.',
      );
    }
    return { appId, appKey };
  }

  private async fetchPage(
    query: string,
    page: number,
    location?: string,
  ): Promise<AdzunaResponse> {
    const { appId, appKey } = this.credentials();
    const url = `${this.baseUrl}/${this.country}/search/${page}`;
    const params: Record<string, string | number> = {
      app_id: appId,
      app_key: appKey,
      what: query,
      results_per_page: this.perPage,
    };
    if (location?.trim()) {
      params.where = location.trim();
    }

    // What people search for is their data: log that a search ran, not its words.
    this.logger.debug(`GET ${url}`);

    try {
      const response = await axios.get<AdzunaResponse>(url, {
        params,
        timeout: this.timeoutMs,
      });
      if (!response.data || typeof response.data !== 'object') {
        throw new BadGatewayException('Job search returned an invalid answer.');
      }
      if (!('results' in response.data)) {
        this.logger.warn(
          `Adzuna answer has no "results"; keys: ${Object.keys(response.data).join(', ')}`,
        );
      }
      return response.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  /** Turns an Adzuna or network failure into the HTTP error our API returns. */
  private mapError(error: unknown): HttpException {
    if (error instanceof HttpException) {
      return error;
    }
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      this.logger.error(
        `Adzuna request failed: status=${status ?? 'none'} code=${error.code ?? 'none'}`,
      );

      if (status === 401 || status === 403) {
        // Our keys are wrong: that is a server problem, not the caller's.
        return new ServiceUnavailableException(
          'Job search is misconfigured on this server.',
        );
      }
      if (status === 429) {
        return new HttpException(
          'Job search is busy. Please try again in a minute.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return new ServiceUnavailableException(
          'Job search timed out. Please try again.',
        );
      }
      return new BadGatewayException(
        `Job search failed${status ? ` (provider status ${status})` : ''}.`,
      );
    }
    this.logger.error('Unexpected job search error', error as Error);
    return new InternalServerErrorException('Unexpected job search error.');
  }

  private numberSetting(
    key: string,
    fallback: number,
    min: number,
    max: number,
  ): number {
    const value = Number(this.config.get<string>(key));
    if (!Number.isInteger(value) || value < min || value > max) {
      return fallback;
    }
    return value;
  }
}
