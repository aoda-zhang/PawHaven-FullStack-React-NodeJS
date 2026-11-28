import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { OptionalAuth } from '@pawhaven/backend-core/decorators';
import { InternalJwt } from '@pawhaven/backend-core/internal-jwt';
import type { InternalJwt as InternalJwtClaims } from '@pawhaven/backend-core/types';
import {
  FILE_UPLOAD_LIMITS,
  type FileUploadResult,
} from '@pawhaven/shared/types';

import { FilesService } from './files.service.js';

@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @OptionalAuth()
  @Post()
  @UseInterceptors(
    FilesInterceptor('files', FILE_UPLOAD_LIMITS.max, {
      limits: {
        fileSize: FILE_UPLOAD_LIMITS.maxSizeBytes,
        files: FILE_UPLOAD_LIMITS.max,
      },
    }),
  )
  async upload(
    @UploadedFiles() files: unknown,
    @Body('folder') folder: unknown,
    @InternalJwt({ allowAnonymous: true }) claims: InternalJwtClaims,
  ): Promise<FileUploadResult> {
    if (files !== undefined && !Array.isArray(files)) {
      throw new BadRequestException(
        'Uploaded files must be sent as multipart file entries',
      );
    }

    const uploaded: Express.Multer.File[] = Array.isArray(files) ? files : [];

    return {
      files: await this.filesService.upload(
        uploaded,
        claims,
        typeof folder === 'string' ? folder : undefined,
      ),
    };
  }
}
