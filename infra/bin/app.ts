import { App, Tags } from 'aws-cdk-lib';
import { PixelEpidemyStack } from '../lib/stack';

const app = new App();
const stack = new PixelEpidemyStack(app, 'PixelEpidemyStack', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION ?? 'ca-central-1' },
  description: 'Pixel Epidemy: static site + WebSocket race server',
});
Tags.of(stack).add('project', 'pixel-epidemy');
