import { ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Role } from "../common/role.enum";
import { RolesGuard } from "../common/roles.guard";
import { UsersController } from "./users.controller";

/** Exerce le garde avec les métadonnées réelles des routes du contrôleur. */
function contextFor(handler: (...args: never[]) => unknown, role: Role): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => UsersController,
    switchToHttp: () => ({ getRequest: () => ({ user: { id: "user-id", role } }) }),
  } as unknown as ExecutionContext;
}

describe("UsersController", () => {
  const guard = new RolesGuard(new Reflector());

  describe.each([
    ["ajout de photo", UsersController.prototype.uploadProfilePhoto],
    ["lecture de photo", UsersController.prototype.profilePhoto],
    ["suppression de photo", UsersController.prototype.removeProfilePhoto],
    ["suppression du compte", UsersController.prototype.deleteProfile],
  ] as const)("routes partagées (%s)", (_label, handler) => {
    it("autorisent les comptes famille comme les seniors", () => {
      expect(guard.canActivate(contextFor(handler, Role.FAMILY))).toBe(true);
      expect(guard.canActivate(contextFor(handler, Role.SENIOR))).toBe(true);
    });
  });

  describe("routes seniors (renouvellement du code)", () => {
    it("reste réservée aux seniors", () => {
      const handler = UsersController.prototype.renewInviteCode;
      expect(guard.canActivate(contextFor(handler, Role.FAMILY))).toBe(false);
      expect(guard.canActivate(contextFor(handler, Role.SENIOR))).toBe(true);
    });
  });
});
