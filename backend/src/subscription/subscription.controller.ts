import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { PLAN_CATALOG } from "../common/subscription-plans";

/**
 * Catalogue public des formules : l'écran d'abonnement de l'app mobile
 * affiche ces prix et limites, sans les dupliquer côté client.
 */
@ApiTags("Formules")
@Controller("subscription")
export class SubscriptionController {
  @Get("plans")
  @ApiOperation({ summary: "Catalogue des formules de l'espace Famille" })
  plans() {
    return PLAN_CATALOG;
  }
}
