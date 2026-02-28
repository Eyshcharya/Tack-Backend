import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';

@Injectable()
export class ImageValidationPipe implements PipeTransform {
  private readonly MAX_SIZE = 5 * 1024 * 1024; // 5MB
  private readonly ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp'];

  transform(file: Express.Multer.File) {
    if (!file) {
      return file; // Optional file, no validation needed
    }

    // Check file size
    if (file.size > this.MAX_SIZE) {
      throw new BadRequestException('File size exceeds 5MB limit');
    }

    // Check MIME type
    if (!this.ALLOWED_MIMETYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        'Invalid file type. Only JPEG, PNG, and WebP images are allowed',
      );
    }

    return file;
  }
}

@Injectable()
export class ImagesValidationPipe implements PipeTransform {
  private readonly MAX_SIZE = 5 * 1024 * 1024; // 5MB
  private readonly ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp'];

  transform(files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      return files; // Optional, no validation needed
    }

    for (const file of files) {
      if (file.size > this.MAX_SIZE) {
        throw new BadRequestException(
          `File "${file.originalname}" exceeds 5MB limit`,
        );
      }

      if (!this.ALLOWED_MIMETYPES.includes(file.mimetype)) {
        throw new BadRequestException(
          `File "${file.originalname}" has invalid type. Only JPEG, PNG, and WebP images are allowed`,
        );
      }
    }

    return files;
  }
}
