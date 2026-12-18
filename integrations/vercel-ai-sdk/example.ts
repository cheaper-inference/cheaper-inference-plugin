import { generateText } from 'ai';
import { createCheaperInference, listChatModels } from './provider.ts';

async function main() {
  if (process.argv[2] !== 'chat') {
    console.table(await listChatModels());
    return;
  }

  const modelId = process.argv[3];
  if (!modelId) throw new Error('Pass a model ID from npm run models.');
  const cheaperInference = createCheaperInference();
  const { text } = await generateText({
    model: cheaperInference(modelId),
    prompt: 'In one sentence, why do sunsets look red?',
    maxOutputTokens: 256,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(60000),
  });
  console.log(text);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
