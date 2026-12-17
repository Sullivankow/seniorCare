import { ForbiddenException } from "@nestjs/common";
import { AlertsService } from "./alerts.service";
import { AlertStatus } from "./alert.entity";
import { Role } from "../common/role.enum";

describe("AlertsService.handle", () => {
  const seniorId = "02d617c5-1be5-4bab-9b41-33f53ce4519a";
  const familyId = "c84930ec-8c3a-44c8-96ca-4fd7c9f347f3";
  const alert = {
    id: "alert-id", seniorId, status: AlertStatus.ACTIVE, message: null,
    latitude: null, longitude: null, createdAt: new Date(), resolvedAt: null,
    resolvedById: null, handledById: null, handledAt: null,
  };
  let repo: { findOne: jest.Mock; save: jest.Mock };
  let links: { assertLinked: jest.Mock };
  let realtime: { emitToSenior: jest.Mock };
  let service: AlertsService;

  beforeEach(() => {
    repo = { findOne: jest.fn().mockResolvedValue({ ...alert }), save: jest.fn(async (a) => a) };
    links = { assertLinked: jest.fn().mockResolvedValue(undefined) };
    realtime = { emitToSenior: jest.fn() };
    service = new AlertsService(
      repo as never, realtime as never,
      { findById: jest.fn().mockResolvedValue({ id: familyId, fullName: "Sophie Martin" }), findByIds: jest.fn().mockResolvedValue([]) } as never,
      links as never, { notifyUrgency: jest.fn() } as never,
      { record: jest.fn().mockResolvedValue(undefined) } as never,
    );
  });

  it("marks the alert handled by a linked family member and notifies in realtime", async () => {
    const result = await service.handle("alert-id", { id: familyId, role: Role.FAMILY } as never);
    expect(links.assertLinked).toHaveBeenCalledWith(familyId, seniorId);
    expect(result.handledById).toBe(familyId);
    expect(result.handledByName).toBe("Sophie Martin");
    expect(realtime.emitToSenior).toHaveBeenCalledWith(seniorId, "alert:updated", expect.anything());
  });

  it("refuses an unlinked family member", async () => {
    links.assertLinked.mockRejectedValue(new ForbiddenException());
    await expect(service.handle("alert-id", { id: familyId, role: Role.FAMILY } as never))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
