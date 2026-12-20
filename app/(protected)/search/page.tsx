'use client';
import React, { useEffect, useState } from 'react';

import { fetchVerse } from '@/actions/fetchVerse';
import { FormError } from '@/app/ui/formMessage';
import { Combobox } from '@/component-library/combobox';
import { Input } from '@/component-library/input';
import { Label } from '@/component-library/label';
import {
  Select,
  SelectItem,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectGroup,
  SelectLabel,
} from '@/component-library/select';
import VerseCard from '@/component-library/verse-card';
import { books, translations } from '@/constants/bible';
import { Card } from '@/component-library/card';

interface IVerseResult {
  id: string;
  text: string;
}

const SearchPage = () => {
  const [book, setBook] = useState<string | undefined>();
  const [chapterNumber, setChapterNumber] = useState<number | undefined>();
  const [verseNumber, setVerseNumber] = useState<number | undefined>();
  const [translation, setTranslation] = useState<string>('ESV');
  const [fetchedVerse, setFetchedVerse] = useState<IVerseResult | undefined>();
  const [lookupError, setLookupError] = useState<{ key: string; message: string } | undefined>();
  const lookupReady = Boolean(book && chapterNumber && verseNumber);
  const lookupKey = lookupReady ? `${book}_${chapterNumber}_${verseNumber}_${translation}` : '';
  useEffect(() => {
    if (!book || !chapterNumber || !verseNumber) {
      return;
    }

    let ignore = false;
    const key = `${book}_${chapterNumber}_${verseNumber}_${translation}`;
    fetchVerse(book, chapterNumber, verseNumber, translation)
      .then((data) => {
        if (ignore) return;
        if (!data) {
          setFetchedVerse(undefined);
          setLookupError({ key, message: 'This verse does not exist in the Bible.' });
          return;
        }
        if ('error' in data) {
          setFetchedVerse(undefined);
          setLookupError({ key, message: data.error });
          return;
        }
        setFetchedVerse(data);
        setLookupError(undefined);
      })
      .catch(() => {
        if (ignore) return;
        setFetchedVerse(undefined);
        setLookupError({ key, message: 'This verse could not be found.' });
      });

    return () => {
      ignore = true;
    };
  }, [book, chapterNumber, verseNumber, translation]);

  const shownVerse =
    lookupReady && fetchedVerse?.id === `${book}_${chapterNumber}_${verseNumber}`
      ? fetchedVerse
      : undefined;
  const shownError = lookupError?.key === lookupKey ? lookupError.message : undefined;
  return (
    <div className="fadein flex flex-col gap-4">
      <Card className="flex flex-row flex-wrap justify-center gap-4 border-none px-4 py-4 md:px-8">
        <div className="flex flex-col gap-2">
          <Label className="text-xs">Book</Label>
          <Combobox
            options={books.map((book) => ({
              value: book.value,
              label: book.label,
            }))}
            onChange={(value) => setBook(value)}
            placeholder="Select a book"
            value={book}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label className="text-xs">Chapter</Label>
          <Input
            type="number"
            className="h-10 dark:bg-background"
            onChange={(e) => setChapterNumber(Number(e.target.value))}
            value={chapterNumber || ''}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label className="text-xs">Verse</Label>
          <Input
            type="number"
            className="h-10 dark:bg-background"
            onChange={(e) => setVerseNumber(Number(e.target.value))}
            value={verseNumber || ''}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label className="text-xs">Translation</Label>
          <Select value={translation} onValueChange={(value) => setTranslation(value)}>
            <SelectTrigger className="h-10 w-[180px]">
              <SelectValue placeholder="Translation" />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectGroup>
                <SelectLabel>Translations</SelectLabel>
                {translations.map((translation) => (
                  <SelectItem key={translation.value} value={translation.value}>
                    {translation.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </Card>
      {shownVerse && (
        <div className="fadein flex flex-col gap-4">
          <VerseCard
            verseText={shownVerse.text}
            verseNumber={verseNumber}
            book={book}
            chapterNumber={chapterNumber}
            translation={translation}
          />
        </div>
      )}
      {!shownVerse && <FormError message={shownError} />}
    </div>
  );
};

export default SearchPage;
