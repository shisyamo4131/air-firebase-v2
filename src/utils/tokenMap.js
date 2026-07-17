/**
 * ひらがなをカタカナに変換します。
 *
 * @param {string} value - 変換対象の文字列
 * @returns {string} カタカナに統一された文字列
 */
function hiraganaToKatakana(value) {
  return value.replace(/[\u3041-\u3096\u309D\u309E]/g, (character) =>
    String.fromCharCode(character.charCodeAt(0) + 0x60),
  );
}

/**
 * tokenMap の生成および検索に使用する文字列を正規化します。
 * - Unicode互換文字をNFKC形式に正規化します。
 * - 英字を小文字に統一します。
 * - ひらがなをカタカナに統一します。
 * - サロゲートペア文字（絵文字など）を除外します。
 * - Firestore のフィールドパスとして使用できない文字を除外します。
 * - 空白文字を除外します。
 *
 * @param {*} value - 正規化対象の値
 * @returns {string} 正規化された文字列（文字列以外が渡された場合は空文字列）
 */
export function normalizeTokenText(value) {
  if (typeof value !== "string") return "";

  const normalized = hiraganaToKatakana(
    value.normalize("NFKC").toLowerCase(),
  );

  return normalized.replace(
    /[\uD800-\uDBFF]|[\uDC00-\uDFFF]|~|\*|\[|\]|\.|\s+/g,
    "",
  );
}

/**
 * 文字列を正規化し、1文字および2文字のN-gramトークンを生成します。
 * - トークンの重複は除外されます。
 * - 正規化後の文字列が空の場合は空配列を返します。
 *
 * @param {*} value - トークン生成対象の値
 * @returns {string[]} 一意なN-gramトークンの配列
 */
export function generateNGramTokens(value) {
  const normalized = normalizeTokenText(value);
  const tokens = new Set();

  for (let i = 0; i < normalized.length; i++) {
    // 1文字トークン
    tokens.add(normalized.substring(i, i + 1));

    // 2文字トークン（範囲内でのみ）
    if (i + 2 <= normalized.length) {
      tokens.add(normalized.substring(i, i + 2));
    }
  }

  return [...tokens];
}

/**
 * 指定した文字列フィールドから1文字および2文字のN-gramを生成し、tokenMapを構築して返します。
 *
 * @param {string[]} fields - tokenMap生成対象のプロパティ名の配列
 * @param {object} instance - 対象インスタンスオブジェクト
 * @returns {{ [token: string]: true } | null}
 *   生成したtokenMapオブジェクト（トークンなしならnull）
 */
export function generateTokenMap(fields = [], instance) {
  if (!Array.isArray(fields) || fields.length === 0) {
    return null;
  }

  // N-gramトークンを一意に保持
  const tokenMap = new Map();

  for (const field of fields) {
    const raw = instance[field];
    if (typeof raw !== "string" || !raw) continue;

    for (const token of generateNGramTokens(raw)) {
      tokenMap.set(token, true);
    }
  }

  // Map → オブジェクトに変換。サイズ0ならnull
  return tokenMap.size > 0 ? Object.fromEntries(tokenMap) : null;
}
