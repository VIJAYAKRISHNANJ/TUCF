import { AtsController } from './ats.controller';
import { AtsService } from './ats.service';

describe('AtsController', () => {
  it('passes the file and the job description to the service', async () => {
    const analyze = jest.fn().mockResolvedValue({ score: 50 });
    const controller = new AtsController({ analyze } as unknown as AtsService);
    const file = { buffer: Buffer.from('%PDF-'), size: 5 };

    await expect(
      controller.analyze(file as Express.Multer.File, {
        jobDescription: 'React developer',
      }),
    ).resolves.toEqual({ score: 50 });
    expect(analyze).toHaveBeenCalledWith(file, 'React developer');
  });
});
