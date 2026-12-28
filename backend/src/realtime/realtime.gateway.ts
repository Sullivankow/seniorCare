import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Server, Socket } from 'socket.io';
import { Repository } from 'typeorm';
import { SeniorLink } from '../links/senior-link.entity';
import { User } from '../users/user.entity';
import { Role } from '../common/role.enum';
import { AdminSessionsService } from '../auth/admin-sessions.service';
import { seniorRoom } from './realtime.events';

/**
 * Passerelle temps réel (namespace /realtime).
 *
 * Connexion : le client envoie son JWT dans `auth: { token }`.
 *  - un SENIOR rejoint la room de son propre compte
 *  - un membre de la FAMILLE rejoint la room de chaque senior qu'il suit
 * Ainsi, un évènement émis vers `senior:<id>` n'atteint que les personnes concernées.
 */
@WebSocketGateway({ namespace: '/realtime' })
// CORS configurée par RealtimeIoAdapter (alignée sur CORS_ORIGINS, comme l'API HTTP).
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;

  constructor(
    private readonly jwt: JwtService,
    @InjectRepository(SeniorLink) private readonly links: Repository<SeniorLink>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly adminSessions: AdminSessionsService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token as string;
      const payload = await this.jwt.verifyAsync<{ sub: string; role: Role; sessionVersion?: number; jti?: string }>(token);
      const user = await this.users.findOneBy({ id: payload.sub });
      // Mêmes contrôles que JwtStrategy : un compte désactivé ne garde pas ses sockets.
      if (!user || !user.isActive || payload.sessionVersion !== user.sessionVersion) throw new Error('Session invalide');
      if (user.role === Role.ADMIN) {
        // Parité avec JwtStrategy : un jeton admin révoqué n'ouvre pas de socket.
        if (!payload.jti) throw new Error('Session admin invalide');
        const session = await this.adminSessions.findActive(user.id, payload.jti);
        if (!session) throw new Error('Session admin révoquée');
        client.data.sessionId = session.id;
      }

      client.join(`user:${payload.sub}`); // room personnelle (utile pour abonner plus tard)
      if (payload.role === Role.SENIOR) {
        client.join(seniorRoom(payload.sub));
      } else {
        const links = await this.links.find({ where: { familyId: payload.sub } });
        links.forEach(({ seniorId }) => client.join(seniorRoom(seniorId)));
      }
    } catch {
      client.disconnect(true); // token absent ou invalide
    }
  }

  /** Diffuse un évènement à toutes les personnes liées à ce senior. */
  emitToSenior(seniorId: string, event: string, payload: unknown) {
    this.server.to(seniorRoom(seniorId)).emit(event, payload);
  }

  /** Abonne immédiatement les appareils connectés d'un proche à un nouveau senior. */
  subscribeFamilyToSenior(familyId: string, seniorId: string) {
    this.server.in(`user:${familyId}`).socketsJoin(seniorRoom(seniorId));
  }

  /** Retire immédiatement tous les appareils du proche de la room du senior. */
  unsubscribeFamilyFromSenior(familyId: string, seniorId: string) {
    this.server.in(`user:${familyId}`).socketsLeave(seniorRoom(seniorId));
  }

  /** Coupe immédiatement les sockets de toutes les sessions d'un compte révoqué. */
  disconnectUser(userId: string) {
    this.server.in(`user:${userId}`).disconnectSockets(true);
  }

  /** Coupe uniquement les sockets ouverts avec la session révoquée. */
  async disconnectUserSession(userId: string, sessionId: string) {
    const sockets = await this.server.in(`user:${userId}`).fetchSockets();
    for (const socket of sockets) {
      if (socket.data?.sessionId === sessionId) socket.disconnect(true);
    }
  }
}
