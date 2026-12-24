// pdf-parse's index.js runs a debug script when it is the main module, so the
// app imports the library file directly. It has the same types as the package.
declare module 'pdf-parse/lib/pdf-parse.js' {
  import pdfParse from 'pdf-parse';
  export = pdfParse;
}
