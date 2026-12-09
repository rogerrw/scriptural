-- CreateEnum
CREATE TYPE "Testament" AS ENUM ('OT', 'NT');

-- CreateTable
CREATE TABLE "bible_books" (
    "id" INTEGER NOT NULL,
    "code" CHAR(3) NOT NULL,
    "name" TEXT NOT NULL,
    "testament" "Testament" NOT NULL,

    CONSTRAINT "bible_books_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bible_translations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "copyright_notice" TEXT,
    "publisher_url" TEXT,
    "is_public" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "bible_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bible_verses" (
    "id" SERIAL NOT NULL,
    "book_id" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL,
    "verse" INTEGER NOT NULL,
    "translation_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "bible_verses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bible_books_code_key" ON "bible_books"("code");

-- CreateIndex
CREATE UNIQUE INDEX "bible_books_name_key" ON "bible_books"("name");

-- CreateIndex
CREATE INDEX "bible_verses_book_id_chapter_verse_idx" ON "bible_verses"("book_id", "chapter", "verse");

-- CreateIndex
CREATE UNIQUE INDEX "bible_verses_translation_id_book_id_chapter_verse_key" ON "bible_verses"("translation_id", "book_id", "chapter", "verse");

-- AddForeignKey
ALTER TABLE "bible_verses" ADD CONSTRAINT "bible_verses_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "bible_books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bible_verses" ADD CONSTRAINT "bible_verses_translation_id_fkey" FOREIGN KEY ("translation_id") REFERENCES "bible_translations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

