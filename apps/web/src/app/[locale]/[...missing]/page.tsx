import { notFound } from 'next/navigation';

/** Catches every unknown address, so that visitors get the "not found" page in their language. */
export default function MissingPage() {
  notFound();
}
