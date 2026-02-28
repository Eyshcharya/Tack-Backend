// src/upload/upload.service.ts
import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { v4 as uuidv4 } from 'uuid';

// Allowed image types
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
];

// Max file size (5MB)
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export interface UploadResult {
  url: string;
  path: string;
  bucket: string;
}

@Injectable()
export class UploadService {
  private logger = new Logger(UploadService.name);
  private supabaseUrl: string;

  // Bucket names from config
  private avatarBucket: string;
  private stitchBucket: string;
  private facialBucket: string;

  constructor(
    private supabaseService: SupabaseService,
    private configService: ConfigService,
  ) {
    this.supabaseUrl = this.configService.get<string>('SUPABASE_URL') || '';
    this.avatarBucket = this.configService.get<string>(
      'SUPABASE_AVATAR_BUCKET',
      'avatars',
    );
    this.stitchBucket = this.configService.get<string>(
      'SUPABASE_STITCH_BUCKET',
      'stitches',
    );
    this.facialBucket = this.configService.get<string>(
      'SUPABASE_FACIAL_BUCKET',
      'facial-analysis',
    );
  }

  /**
   * Upload user avatar
   */
  async uploadAvatar(
    file: Express.Multer.File,
    userId: string,
  ): Promise<UploadResult> {
    this.validateFile(file);

    const fileName = this.generateFileName(file, userId);
    const filePath = `${userId}/${fileName}`;

    return this.uploadToSupabase(file, this.avatarBucket, filePath);
  }

  /**
   * Upload stitch (post) image
   */
  async uploadStitchImage(
    file: Express.Multer.File,
    userId: string,
  ): Promise<UploadResult> {
    this.validateFile(file);

    const fileName = this.generateFileName(file, userId);
    const filePath = `${userId}/${fileName}`;

    return this.uploadToSupabase(file, this.stitchBucket, filePath);
  }

  /**
   * Upload multiple stitch images
   */
  async uploadStitchImages(
    files: Express.Multer.File[],
    userId: string,
  ): Promise<UploadResult[]> {
    const uploadPromises = files.map((file) =>
      this.uploadStitchImage(file, userId),
    );

    return Promise.all(uploadPromises);
  }

  /**
   * Upload facial analysis photo (private bucket)
   */
  async uploadFacialPhoto(
    file: Express.Multer.File,
    userId: string,
  ): Promise<UploadResult> {
    this.validateFile(file);

    const fileName = this.generateFileName(file, userId);
    const filePath = `${userId}/${fileName}`;

    return this.uploadToSupabase(file, this.facialBucket, filePath, false);
  }

  /**
   * Upload face image for user profile (public bucket)
   */
  async uploadFaceImage(
    file: Express.Multer.File,
    userId: string,
  ): Promise<UploadResult> {
    this.validateFile(file);

    const fileName = this.generateFileName(file, userId);
    const filePath = `face-images/${userId}/${fileName}`;

    return this.uploadToSupabase(file, this.avatarBucket, filePath);
  }

  /**
   * Delete a file from storage
   */
  async deleteFile(bucket: string, filePath: string): Promise<void> {
    const { error } = await this.supabaseService.storage
      .from(bucket)
      .remove([filePath]);

    if (error) {
      this.logger.error(`Failed to delete file: ${error.message}`);
      throw new InternalServerErrorException('Failed to delete file');
    }

    this.logger.log(`Deleted file: ${bucket}/${filePath}`);
  }

  /**
   * Delete user avatar
   */
  async deleteAvatar(userId: string, fileName: string): Promise<void> {
    const filePath = `${userId}/${fileName}`;
    return this.deleteFile(this.avatarBucket, filePath);
  }

  /**
   * Delete stitch image
   */
  async deleteStitchImage(userId: string, fileName: string): Promise<void> {
    const filePath = `${userId}/${fileName}`;
    return this.deleteFile(this.stitchBucket, filePath);
  }

  /**
   * Get signed URL for private files (facial analysis photos)
   */
  async getSignedUrl(
    bucket: string,
    filePath: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    const { data, error } = await this.supabaseService.storage
      .from(bucket)
      .createSignedUrl(filePath, expiresIn);

    if (error) {
      this.logger.error(`Failed to create signed URL: ${error.message}`);
      throw new InternalServerErrorException('Failed to create signed URL');
    }

    return data.signedUrl;
  }

  /**
   * Get signed URL for facial analysis photo
   */
  async getFacialPhotoUrl(
    userId: string,
    fileName: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    const filePath = `${userId}/${fileName}`;
    return this.getSignedUrl(this.facialBucket, filePath, expiresIn);
  }

  /**
   * Core upload function
   */
  private async uploadToSupabase(
    file: Express.Multer.File,
    bucket: string,
    filePath: string,
    isPublic: boolean = true,
  ): Promise<UploadResult> {
    const { data, error } = await this.supabaseService.storage
      .from(bucket)
      .upload(filePath, file.buffer, {
        contentType: file.mimetype,
        upsert: true, // Overwrite if exists
      });

    if (error) {
      this.logger.error(`Upload failed: ${error.message}`);
      throw new InternalServerErrorException(
        `Failed to upload file: ${error.message}`,
      );
    }

    // Generate the public URL
    let url: string;

    if (isPublic) {
      const { data: urlData } = this.supabaseService.storage
        .from(bucket)
        .getPublicUrl(filePath);
      url = urlData.publicUrl;
    } else {
      // For private files, generate a signed URL
      url = await this.getSignedUrl(bucket, filePath);
    }

    this.logger.log(`Uploaded file: ${bucket}/${filePath}`);

    return {
      url,
      path: data.path,
      bucket,
    };
  }

  /**
   * Validate file before upload
   */
  private validateFile(file: Express.Multer.File): void {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Invalid file type. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`,
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File too large. Maximum size: ${MAX_FILE_SIZE / 1024 / 1024}MB`,
      );
    }
  }

  /**
   * Generate unique file name
   */
  private generateFileName(file: Express.Multer.File, userId: string): string {
    const fileExtension = file.originalname.split('.').pop();
    const uniqueId = uuidv4();
    const timestamp = Date.now();

    return `${timestamp}-${uniqueId}.${fileExtension}`;
  }
}
