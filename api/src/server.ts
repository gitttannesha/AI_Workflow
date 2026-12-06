import { createApp } from './app';
import { env } from './config/env';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`LeadFlow API listening on http://localhost:${env.PORT}`);
});
