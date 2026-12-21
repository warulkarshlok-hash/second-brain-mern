import { Auth0Provider } from "@auth0/auth0-react";

const settings = {
  VITE_AUTH0_DOMAIN: import.meta.env.VITE_AUTH0_DOMAIN?.trim(),
  VITE_AUTH0_CLIENT_ID: import.meta.env.VITE_AUTH0_CLIENT_ID?.trim(),
  VITE_AUTH0_AUDIENCE: import.meta.env.VITE_AUTH0_AUDIENCE?.trim(),
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL?.trim(),
};

const missingSettings = Object.entries(settings)
  .filter(([, value]) => !value)
  .map(([key]) => key);

function ConfigurationError() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <section
        className="w-full max-w-lg rounded-2xl border border-border bg-surface p-8 shadow-sm"
        role="alert"
      >
        <h1 className="text-xl font-semibold text-heading">Authentication needs configuration</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Add the following settings to the client environment, then restart the development server:
        </p>
        <ul className="mt-4 list-inside list-disc space-y-1 text-sm font-medium text-heading">
          {missingSettings.map((setting) => (
            <li key={setting}>{setting}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function AuthProvider({ children }) {
  if (missingSettings.length > 0) {
    return <ConfigurationError />;
  }

  return (
    <Auth0Provider
      domain={settings.VITE_AUTH0_DOMAIN}
      clientId={settings.VITE_AUTH0_CLIENT_ID}
      cacheLocation="localstorage"
      useRefreshTokens={true}
      authorizationParams={{
        audience: settings.VITE_AUTH0_AUDIENCE,
        redirect_uri: window.location.origin,
      }}
    >
      {children}
    </Auth0Provider>
  );
}

export default AuthProvider;
