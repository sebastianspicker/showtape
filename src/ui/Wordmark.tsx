/** The product name lettered on a strip of gaffer tape. Drawn as shapes, so it needs no font. */
export function Wordmark() {
  return (
    <svg className="wordmark" viewBox="0 0 269 62" aria-hidden="true" focusable="false">
      <path
        className="wordmark__tape"
        d="M2 1L266 0L268 9L265 17L269 27L266 38L268 48L267 61L3 62L0 51L4 42L1 32L3 21L0 11Z"
      />
      <g className="wordmark__letters" transform="translate(15 11)">
        <path
          transform="translate(0 0)"
          d="M23 11.5V8.5L18.5 4H8.5L4 8.5V15L8.5 19.4L18.6 21.4L23 25.6V32L18.4 36.4H8.4L3.6 31.8V28.4"
        />
        <path transform="translate(30 0)" d="M4 0L3.6 40.4M22.6 0L23 40.4M4 20.6L22.8 19.6" />
        <path transform="translate(60 0)" d="M8.6 4H18.2L23 8.8V31.6L18.4 36.4H8.4L3.8 31.8V8.6Z" />
        <path transform="translate(90 0)" d="M3 0L8.6 39.6M8.4 38L17 9.6L25.6 38M25.4 39.6L31 0" />
        <path transform="translate(127.4 0)" d="M-0.4 4.6L25 3.6M12.4 4L12 40.4" />
        <path transform="translate(154.8 0)" d="M3 40.4L10.4 4H17L24.4 40.4M6 28.4L21.6 27.8" />
        <path transform="translate(185.2 0)" d="M4 40.4V4H18.4L23 8.6V18.4L18.4 23.2H4" />
        <path transform="translate(214.2 0)" d="M22.4 4H4V36.4H23M4 20.6L19.6 19.8" />
      </g>
    </svg>
  );
}
