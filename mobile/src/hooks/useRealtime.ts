import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { REALTIME_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import { RealtimeEvents } from '../api/events';

type RealtimePayloadByEvent = {
  [RealtimeEvents.CHECKIN_CREATED]: unknown;
  [RealtimeEvents.CHECKIN_DELETED]: unknown;
  [RealtimeEvents.ALERT_CREATED]: { seniorName?: string };
  [RealtimeEvents.ALERT_RESOLVED]: unknown;
  [RealtimeEvents.ALERT_UPDATED]: unknown;
  [RealtimeEvents.ALERT_DELETED]: unknown;
  [RealtimeEvents.VOICE_MESSAGE_CREATED]: unknown;
  [RealtimeEvents.VOICE_MESSAGE_DELETED]: unknown;
  [RealtimeEvents.PHOTO_CREATED]: unknown;
  [RealtimeEvents.PHOTO_REACTION_UPDATED]: unknown;
  [RealtimeEvents.PHOTO_DELETED]: unknown;
  [RealtimeEvents.DAILY_ITEM_UPDATED]: { seniorId: string };
  [RealtimeEvents.HELP_REQUEST_UPDATED]: { seniorId: string; requestId: string };
};

type EventName = keyof RealtimePayloadByEvent;
type Handlers = Partial<{
  [Event in EventName]: (payload: RealtimePayloadByEvent[Event]) => void;
}>;

/**
 * Se connecte au flux temps réel tant que l'écran est affiché et appelle les handlers
 * correspondant aux évènements reçus.
 *
 * Exemple :
 *   useRealtime({ 'alert:created': (p) => Alert.alert('Urgence', p.seniorName) });
 *
 * Les handlers sont lus via une ref : pas besoin de les mémoïser, la connexion n'est pas recréée.
 */
export function useRealtime(handlers: Handlers) {
  const { token } = useAuth();
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!token) return;
    const socket = io(REALTIME_URL, {
      auth: { token },
      transports: ['websocket'], // WebSocket direct (plus fiable sur React Native)
      reconnection: true,
    });

    // On écoute chaque évènement déclaré ; l'appel passe toujours par la ref (dernier handler)
    Object.keys(handlersRef.current).forEach((event) => {
      const eventName = event as EventName;
      socket.on(eventName, (payload: unknown) => {
        // Socket.IO est la frontière non typée : les handlers métier restent typés par nom d'événement.
        const handler = handlersRef.current[eventName] as ((value: unknown) => void) | undefined;
        handler?.(payload);
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [token]);
}
