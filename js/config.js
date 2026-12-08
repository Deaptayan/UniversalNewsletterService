// Public identifiers only. Cognito's app client has no client secret.
export const config = Object.freeze({
  mode: "aws", // "demo" | "aws"
  environment: "development",
  apiBaseUrl: "https://xhalo8hh53.execute-api.ap-south-1.amazonaws.com",
  awsRegion: "ap-south-1",
  cognitoUserPoolId: "ap-south-1_topLFvHlN",
  cognitoAppClientId: "65avib16he630gr5dfpm9urvag",
  cognitoDomain: "https://ap-south-1toplfvhlN.auth.ap-south-1.amazoncognito.com",
  cognitoAuthorizationUrl: "https://ap-south-1toplfvhlN.auth.ap-south-1.amazoncognito.com/oauth2/authorize",
  cognitoTokenUrl: "https://ap-south-1toplfvhlN.auth.ap-south-1.amazoncognito.com/oauth2/token",
  cognitoLogoutUrl: "https://ap-south-1toplfvhlN.auth.ap-south-1.amazoncognito.com/logout",
  cognitoIssuer: "https://cognito-idp.ap-south-1.amazonaws.com/ap-south-1_topLFvHlN",
  callbackUrl: "http://localhost:8000/",
  signOutUrl: "http://localhost:8000/",
  oauthScopes: "openid email phone profile",
});

export const isDemo = config.mode === "demo";
