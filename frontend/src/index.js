import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter as Router } from 'react-router-dom'
import { Provider } from 'react-redux'
import * as serviceWorkerRegistration from './serviceWorkerRegistration';
import { store } from './store/store'
import { RootCmp } from './root-cmp'
import './assets/styles/main.scss'
import { GoogleOAuthProvider } from '@react-oauth/google';

// Global Error Listener
window.onerror = (message, source, lineno, colno, error) => {
  console.log(
    `❌ %c[General Error] %c${message}`,
    "color: #FA5252; font-weight: bold;",
    "color: #1B2D1F;",
    { source, lineno, colno, error }
  );
};

window.onunhandledrejection = (event) => {
  console.log(
    `❌ %c[Unhandled Promise Rejection] %c${event.reason}`,
    "color: #FA5252; font-weight: bold;",
    "color: #1B2D1F;",
    event
  );
};

// Placeholder keeps the app from white-screening when env is unset.
// Real Google login still needs REACT_APP_GOOGLE_CLIENT_ID.
const googleClientId =
  process.env.REACT_APP_GOOGLE_CLIENT_ID ||
  '000000000000-placeholder.apps.googleusercontent.com'

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <GoogleOAuthProvider clientId={googleClientId}>
    <Provider store={store}>
      <Router>
        <RootCmp />
      </Router>
    </Provider>
  </GoogleOAuthProvider>
)

// Avoid stale PWA caches white-screening deploys on Vercel.
serviceWorkerRegistration.unregister();