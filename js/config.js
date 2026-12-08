// Public identifiers only. Cognito's app client has no client secret.
const currentLocation = globalThis.location || new URL("http://localhost:8000/");
const isLocalDevelopment = ["localhost", "127.0.0.1"].includes(currentLocation.hostname);
const appBaseUrl = isLocalDevelopment ? `${currentLocation.origin}/` : "https://deaptayan.github.io/UniversalNewsletterService/";

export const config = Object.freeze({
  mode: "aws", // "demo" | "aws"
  environment: isLocalDevelopment ? "development" : "production",
  apiBaseUrl: "https://xhalo8hh53.execute-api.ap-south-1.amazonaws.com",
  awsRegion: "ap-south-1",
  cognitoUserPoolId: "ap-south-1_topLFvHlN",
  cognitoAppClientId: "65avib16he630gr5dfpm9urvag",
  cognitoDomain: "https://ap-south-1toplfvhlN.auth.ap-south-1.amazoncognito.com",
  cognitoAuthorizationUrl: "https://ap-south-1toplfvhlN.auth.ap-south-1.amazoncognito.com/oauth2/authorize",
  cognitoTokenUrl: "https://ap-south-1toplfvhlN.auth.ap-south-1.amazoncognito.com/oauth2/token",
  cognitoLogoutUrl: "https://ap-south-1toplfvhlN.auth.ap-south-1.amazoncognito.com/logout",
  cognitoIssuer: "https://cognito-idp.ap-south-1.amazonaws.com/ap-south-1_topLFvHlN",
  callbackUrl: appBaseUrl,
  signOutUrl: appBaseUrl,
  oauthScopes: "openid email phone profile",
});

export const isDemo = config.mode === "demo";
