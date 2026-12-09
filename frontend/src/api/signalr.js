import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';

const HUB_URL = import.meta.env.VITE_SIGNALR_URL || '/hubs/tournament';

/**
 * Creates a reusable SignalR HubConnection for the SenseiDesk TournamentHub.
 */
export function createTournamentHubConnection() {
  return new HubConnectionBuilder()
    .withUrl(HUB_URL)
    .withAutomaticReconnect()
    .configureLogging(LogLevel.Warning)
    .build();
}
