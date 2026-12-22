import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Answer, WordLocal, WordLocalStore, WordLocalV0, WordLocalV1 } from "./types";
import { oldCalcCorrectAnswers } from "./utils";
import { STREAK_THRESHOLD } from "./globals";

export const useWordStore = create<WordLocalStore>()(
  persist(
    (set, get) => ({
      words: {},
      deleteWord: (wordId: string) => {
        const updatedWords = { ...get().words };
        if (updatedWords[wordId]) {
          delete updatedWords[wordId];
          set({ words: updatedWords });
        }
      },

      addWord: (vocabId: string, wordId: string, word: string, translation: string) => {
        const updatedWords = { ...get().words };

        if (!updatedWords[wordId]) {
          updatedWords[wordId] = {
            _id: wordId,
            vocabId,
            word,
            translation,
            trained: 0,
            answCor: 0,
            streak: 0
          }
          set({ words: updatedWords });
        }
      },

      editWord: (wordId: string, newWord: string, newTranslation: string) => {
        const updatedWords = { ...get().words };
        if (updatedWords[wordId]) {
          updatedWords[wordId].word = newWord;
          updatedWords[wordId].translation = newTranslation;

          set({ words: updatedWords });
        }
      },

      deleteAllVocabWords: (vocabId: string) => {
        const updatedWords = { ...get().words };
        for (const [k, v] of Object.entries(updatedWords)) {
          if (updatedWords[k].vocabId === vocabId) {
            delete updatedWords[k];
          }
        }

        set({ words: updatedWords });
      },

      updateProgress: (answers: Answer[]) => {
        const updatedWords = { ...get().words };
        answers.forEach(a => {
          const curWord = updatedWords[a._id];
          if (curWord) {
            curWord.trained++;
            const isGuessCorrect = curWord.word === a.userAnswer;
            if (isGuessCorrect) {
              curWord.streak++;
              if (curWord.streak >= STREAK_THRESHOLD) {
                // register double points when on hot streak
                curWord.answCor = Math.min(curWord.trained, curWord.answCor + 2);
              } else {
                curWord.answCor++;
              }
            } else {
              curWord.streak = 0;
            }
          }
        });
        set({ words: updatedWords });
      },

      addCsv: (vocabId: string, words: WordLocal[]) => {
        const updatedWords = { ...get().words };

        words.forEach(w => {
          if (w.vocabId === vocabId && w.word && w.translation) {
            updatedWords[w._id] = w;
          }
        });

        set({ words: updatedWords });
      }
    }),
    {
      name: "words",
      version: 2,
      migrate: (persistedState, version) => {
        let state = persistedState;
        // add answCor, delete progress
        if (version < 1) {
          const oldState = state as {
            words: Record<string, WordLocalV0>;
          };
          const migratedWords: Record<string, WordLocalV1> = Object.fromEntries(
            Object.entries(oldState.words).map(([key, ow]) => {
              const { progress, ...rest } = ow;
              return [
                key,
                {
                  ...rest,
                  answCor: oldCalcCorrectAnswers(ow),
                },
              ];
            })
          );
          state = {
            ...oldState,
            words: migratedWords,
          }
        }

        // add streak
        if (version < 2) {
          const oldState = state as {
            words: Record<string, WordLocalV1>;
          };
          const migratedWords: Record<string, WordLocal> = Object.fromEntries(
            Object.entries(oldState.words).map(([key, ow]) => {
              return [
                key,
                {
                  ...ow,
                  streak: 0,
                },
              ];
            })
          );
          state = {
            ...oldState,
            words: migratedWords,
          }
        }
        return state;
      }
    },
  ),
)
