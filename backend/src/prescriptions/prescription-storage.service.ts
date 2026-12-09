import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MediaStorageService } from "../media/media-storage.service";

@Injectable()
export class PrescriptionStorageService extends MediaStorageService {
  constructor(config: ConfigService) {
    super(config, "PRESCRIPTION_STORAGE_DIR", "uploads/prescriptions");
  }
}
