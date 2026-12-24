import type { AuthenticatedRequest } from '../auth/authenticated-user';
import { AtsController } from './ats.controller';
import { AtsService } from './ats.service';

describe('AtsController', () => {
  const analyze = jest.fn().mockResolvedValue({ score: 50 });
  const history = jest.fn().mockResolvedValue([]);
  const controller = new AtsController({
    analyze,
    history,
  } as unknown as AtsService);
  const req = { user: { id: 'u1' } } as AuthenticatedRequest;

  it('passes the user, the file and the job description to the service', async () => {
    const file = { buffer: Buffer.from('%PDF-'), size: 5 };
    await expect(
      controller.analyze(req, file as Express.Multer.File, {
        jobDescription: 'React developer',
      }),
    ).resolves.toEqual({ score: 50 });
    expect(analyze).toHaveBeenCalledWith(req.user, file, 'React developer');
  });

  it('returns the history of the logged-in user', async () => {
    await controller.results(req);
    expect(history).toHaveBeenCalledWith('u1');
  });
});
