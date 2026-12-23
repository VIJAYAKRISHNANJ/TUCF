import {
  BadGatewayException,
  HttpException,
  HttpStatus,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { AdzunaResponse, AdzunaService } from './adzuna.service';

// Jest allows a mock factory to use outer variables whose names start with "mock".
const mockedGet = jest.fn<
  Promise<AxiosResponse>,
  [string, AxiosRequestConfig?]
>();

jest.mock('axios', () => {
  const actual = jest.requireActual<typeof import('axios')>('axios');
  return {
    __esModule: true,
    default: {
      get: (url: string, config?: AxiosRequestConfig) => mockedGet(url, config),
      isAxiosError: (error: unknown) => actual.isAxiosError(error),
    },
    AxiosError: actual.AxiosError,
  };
});

function config(values: Record<string, string | undefined>) {
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

const keys = { ADZUNA_APP_ID: 'id', ADZUNA_API_KEY: 'key' };

function ok(data: AdzunaResponse) {
  return Promise.resolve({ data, status: 200 } as AxiosResponse);
}

function httpError(status: number) {
  return new AxiosError('failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    data: {},
  } as AxiosResponse);
}

describe('AdzunaService', () => {
  let service: AdzunaService;

  beforeAll(() => {
    // Keep test output clean; the service logs every failure on purpose.
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
  });

  beforeEach(() => {
    mockedGet.mockReset();
    service = new AdzunaService(config(keys));
  });

  it('returns results, total and the page size on success', async () => {
    mockedGet.mockReturnValueOnce(
      ok({ results: [{ id: '1', title: 'React dev' }], count: 42 }),
    );

    const result = await service.searchJobs('react', 'chennai', 2);

    expect(result).toEqual({
      results: [{ id: '1', title: 'React dev' }],
      total: 42,
      perPage: 10,
      usedFallbackWithoutWhere: false,
    });
    const [url, options] = mockedGet.mock.calls[0];
    expect(url).toBe('https://api.adzuna.com/v1/api/jobs/in/search/2');
    expect(options?.params).toMatchObject({
      what: 'react',
      where: 'chennai',
      results_per_page: 10,
    });
    expect(options?.timeout).toBe(10_000);
  });

  it('reads country, page size and timeout from the environment', async () => {
    service = new AdzunaService(
      config({
        ...keys,
        ADZUNA_COUNTRY: 'GB',
        ADZUNA_RESULTS_PER_PAGE: '20',
        ADZUNA_TIMEOUT_MS: '3000',
      }),
    );
    mockedGet.mockReturnValueOnce(ok({ results: [], count: 0 }));

    await service.searchJobs('react', '', 1);

    const [url, options] = mockedGet.mock.calls[0];
    expect(url).toContain('/gb/search/1');
    expect(options?.params).toMatchObject({ results_per_page: 20 });
    expect(options?.params).not.toHaveProperty('where');
    expect(options?.timeout).toBe(3000);
  });

  it('ignores a page size outside 1–50', () => {
    service = new AdzunaService(
      config({ ...keys, ADZUNA_RESULTS_PER_PAGE: '500' }),
    );
    expect(service.perPage).toBe(10);
  });

  it('retries without the city when the city has no results', async () => {
    mockedGet
      .mockReturnValueOnce(ok({ results: [], count: 0 }))
      .mockReturnValueOnce(ok({ results: [{ id: '9' }], count: 1 }));

    const result = await service.searchJobs('react', 'nowhere', 1);

    expect(mockedGet).toHaveBeenCalledTimes(2);
    expect(mockedGet.mock.calls[1][1]?.params).not.toHaveProperty('where');
    expect(result.usedFallbackWithoutWhere).toBe(true);
    expect(result.results).toHaveLength(1);
  });

  it('does not retry when no city was given', async () => {
    mockedGet.mockReturnValueOnce(ok({ results: [], count: 0 }));

    const result = await service.searchJobs('react', '', 1);

    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ results: [], total: 0 });
  });

  it('maps Adzuna 401 (bad keys) to 503, not 401', async () => {
    mockedGet.mockRejectedValueOnce(httpError(401));
    await expect(service.searchJobs('react', '', 1)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('maps Adzuna 429 to our 429', async () => {
    mockedGet.mockRejectedValueOnce(httpError(429));
    await expect(service.searchJobs('react', '', 1)).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it('maps a timeout to 503', async () => {
    mockedGet.mockRejectedValueOnce(
      new AxiosError('timeout of 10000ms exceeded', 'ECONNABORTED'),
    );
    await expect(service.searchJobs('react', '', 1)).rejects.toThrow(
      'Job search timed out. Please try again.',
    );
  });

  it('maps any other Adzuna failure to 502', async () => {
    mockedGet.mockRejectedValueOnce(httpError(500));
    await expect(service.searchJobs('react', '', 1)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  it('refuses with 503 and calls nothing when the keys are missing', async () => {
    service = new AdzunaService(config({}));
    await expect(service.searchJobs('react', '', 1)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it('never puts the API key in an error message', async () => {
    mockedGet.mockRejectedValueOnce(httpError(401));
    const error = (await service
      .searchJobs('react', '', 1)
      .catch((e: unknown) => e)) as HttpException;
    expect(JSON.stringify(error.getResponse())).not.toContain('key');
  });
});
