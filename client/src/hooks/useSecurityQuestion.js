import { useEffect, useState } from 'react';
import { getSecurityQuestion } from '../api/auth.js';

// Same text as the server's SECURITY_QUESTION; shown until the request returns.
const DEFAULT_QUESTION = 'What was the name of your first school?';

export function useSecurityQuestion() {
  const [question, setQuestion] = useState(DEFAULT_QUESTION);
  useEffect(() => {
    getSecurityQuestion().then(setQuestion).catch(() => {});
  }, []);
  return question;
}
