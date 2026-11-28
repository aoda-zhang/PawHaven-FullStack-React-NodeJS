import { BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthMetadataKey } from '@pawhaven/backend-core/decorators';
import { InternalJwtKind } from '@pawhaven/backend-core/types';
import { describe, expect, it, vi } from 'vitest';

import { FilesController } from './files.controller.js';
import { FilesService } from './files.service.js';

const CLAIMS = {
  aud: 'document-service',
  iat: 0,
  exp: 0,
  rid: 'trace-1',
  kind: InternalJwtKind.AUTHENTICATED,
  sub: 'user-1',
};

const buildFile = (mimetype: string): Express.Multer.File =>
  ({
    originalname: 'upload.bin',
    buffer: Buffer.from('file-bytes'),
    size: 10,
    mimetype,
  }) as Express.Multer.File;

const buildController = (upload: FilesService['upload']) =>
  new FilesController({ upload } as unknown as FilesService);

describe('FilesController', () => {
  it('allows optional authentication while retaining the internal JWT guard', () => {
    const reflector = new Reflector();

    const isOptional = reflector.getAllAndOverride(AuthMetadataKey.OPTIONAL, [
      FilesController.prototype.upload,
      FilesController,
    ]);
    expect(isOptional).toBeTruthy();
  });

  it('allows anonymous uploads with any generic folder namespace', async () => {
    const upload = vi.fn<FilesService['upload']>().mockResolvedValue([]);
    const controller = buildController(upload);
    const guestClaims = { ...CLAIMS, kind: InternalJwtKind.ANONYMOUS };

    await expect(
      controller.upload([buildFile('image/jpeg')], 'other-folder', guestClaims),
    ).resolves.toEqual({ files: [] });
    expect(upload).toHaveBeenCalledWith(
      [expect.anything()],
      guestClaims,
      'other-folder',
    );
  });

  it('rejects a files value that is not a list', async () => {
    const upload = vi.fn<FilesService['upload']>().mockResolvedValue([]);
    const controller = buildController(upload);

    await expect(
      controller.upload('not-a-list', 'report-animal', CLAIMS),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(upload).not.toHaveBeenCalled();
  });

  it('drops a folder value that is not a string', async () => {
    const upload = vi.fn<FilesService['upload']>().mockResolvedValue([]);
    const controller = buildController(upload);
    const jpeg = buildFile('image/jpeg');

    await controller.upload([jpeg], { nested: 'folder' }, CLAIMS);

    expect(upload).toHaveBeenCalledWith([jpeg], CLAIMS, undefined);
  });

  it('forwards files, the authenticated user and the folder to the service', async () => {
    const uploaded = [
      {
        key: 'report-animal/a.webp',
        size: 10,
        contentType: 'image/webp',
      },
    ];
    const upload = vi.fn<FilesService['upload']>().mockResolvedValue(uploaded);
    const controller = buildController(upload);
    const jpeg = buildFile('image/jpeg');
    const webp = buildFile('image/webp');

    await expect(
      controller.upload([jpeg, webp], 'report-animal', CLAIMS),
    ).resolves.toEqual({ files: uploaded });
    expect(upload).toHaveBeenCalledWith([jpeg, webp], CLAIMS, 'report-animal');
  });
});
