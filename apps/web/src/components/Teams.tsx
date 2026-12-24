export function Crest({ fox }: { fox: boolean }) {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" className="crest">
      {fox ? (
        <>
          <path fill="#ff863f" d="M3 5L22 16L30 14L38 16L57 5L52 30L56 38L30 56L4 38L8 30Z" />
          <path fill="#872d30" d="M8 12L19 19L11 26ZM52 12L41 19L49 26Z" />
          <path fill="#fff1d9" d="M5 37L14 29L25 37L30 51L35 37L46 29L55 37L30 56Z" />
          <path fill="#172033" d="M13 25L25 31V34L17 32ZM47 25L35 31V34L43 32ZM24 46H36L30 53Z" />
        </>
      ) : (
        <>
          <path fill="#51cfff" d="M0 6L25 18L30 26L35 18L60 6L51 27L37 36L30 55L23 36L9 27Z" />
          <path fill="#157fce" d="M9 27L29 34L23 36ZM51 27L31 34L37 36ZM25 37L30 55L35 37Z" />
          <path
            fill="#e6faff"
            d="M3 10L24 24L27 31L13 24ZM57 10L36 24L33 31L47 24ZM23 19L30 12L39 17L33 19L30 27Z"
          />
          <path fill="#ffc847" d="M34 15L42 18L34 20Z" />
        </>
      )}
    </svg>
  );
}
