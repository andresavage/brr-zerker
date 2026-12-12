/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TURN_URLS?: string;
  readonly VITE_TURN_USERNAME?: string;
  readonly VITE_TURN_CREDENTIAL?: string;
  /** Auth0 tenant domain, e.g. brr-zerker.us.auth0.com. Login UI is hidden unless all four account vars are set. */
  readonly VITE_AUTH0_DOMAIN?: string;
  /** Client ID of the Auth0 Single Page Application. */
  readonly VITE_AUTH0_CLIENT_ID?: string;
  /** Identifier of the Auth0 API; must match the server's AUTH0_AUDIENCE. */
  readonly VITE_AUTH0_AUDIENCE?: string;
  /** Base URL of the coins API in server/, e.g. http://localhost:8787. */
  readonly VITE_API_URL?: string;
}
