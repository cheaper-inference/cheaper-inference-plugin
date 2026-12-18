# Cheaper Inference with Vercel AI SDK

Use the [AI SDK OpenAI-compatible provider](https://ai-sdk.dev/providers/openai-compatible-providers/cheaper-inference) directly with a Cheaper Inference API key. Requests go to Cheaper Inference. No Vercel AI Gateway account is required.

## Find a model

Run these commands in this directory with Node.js 24 or later.

```sh
npm install
npm run models
```

This reads the [public catalog](https://api.cheaperinference.com/public/models) without credentials. It lists text models that accept Chat Completions and excludes batch-only chat offers. Input and output prices are advertised USD per million tokens. Rates can vary by request and time.

## Send a request

Set `CHEAPER_INFERENCE_API_KEY` in your server environment. Keep the key out of browser code and source control. Pass an exact ID from the catalog. This example sends one billable request.

```sh
npm run chat -- gpt-5.4
```

## Stream from an app

Install `ai@7`, `@ai-sdk/openai-compatible@3` and `zod@4`, then copy `provider.ts` into your server code. Pick a model with `supports_streaming` enabled.

```ts
import { streamText } from 'ai';
import { createCheaperInference } from './provider.ts';

const cheaperInference = createCheaperInference();
const result = streamText({
  model: cheaperInference('gpt-5.4'),
  prompt: 'In one sentence, why do sunsets look red?',
});

for await (const part of result.textStream) process.stdout.write(part);
console.log(await result.usage);
```

You can also call `generateText` as shown in [example.ts](./example.ts). The provider accepts a server-side `apiKey` option for runtimes without environment variables.

## Verify

Run `npm test` to exercise the real SDK with simulated HTTP responses. These tests use no credentials or credits.
