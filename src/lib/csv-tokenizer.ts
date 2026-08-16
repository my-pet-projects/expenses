export function tokenizeDelimitedLine(line: string, delimiter: "," | ";"): string[] {
  const fields: string[] = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === '"') {
      i++;
      let field = "";
      while (i < line.length) {
        if (line[i] === '"' && line[i + 1] === '"') {
          field += '"';
          i += 2;
        } else if (line[i] === '"') {
          i++;
          break;
        } else {
          field += line[i++]!;
        }
      }
      fields.push(field);
      if (line[i] === delimiter) i++;
    } else if (line[i] === delimiter) {
      fields.push("");
      i++;
    } else {
      let field = "";
      while (i < line.length && line[i] !== delimiter) field += line[i++]!;
      fields.push(field.trim());
      if (line[i] === delimiter) i++;
    }
  }
  return fields;
}
