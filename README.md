# Quiz Gen

A static, serverless quiz application. The dropdown is driven by `quizzes/index.json`, so no Python, server, or backend is needed.

## How to add another quiz

1. Put the new `.json` file inside `quizzes/`.

2. Add an entry for it in `quizzes/index.json`, following this format:

   ```json
   {
     "filename": "new_quiz.json",
     "title": "New Quiz",
     "questionCount": 50
   }
   ```

3. Deploy the updated folder to Cloudflare Pages.

The dropdown reads `index.json`, so newly catalogued quizzes appear after deployment. No Python, server, or backend is needed.
