import React, { useEffect, useState } from 'react';
import './holiday.css';

const flakes = Array.from({ length: 30 }, (_, index) => ({
  left: ((index * 37 + 11) % 97) + '%',
  '--flake-size': 8 + (index * 7 % 13) + 'px',
  '--flake-duration': 12 + (index * 17 % 19) * .56 + 's',
  '--flake-delay': -(index * 3.17 % 19) + 's',
  '--flake-sway': (index % 2 ? 1 : -1) * (18 + index * 13 % 46) + 'px',
  '--flake-opacity': .42 + (index * 3 % 8) * .055,
  '--flake-turn': (index % 2 ? 1 : -1) * (55 + index * 13 % 90) + 'deg'
}));

function Snowfall() {
  const [visible, setVisible] = useState(() => !document.hidden);

  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  return (
    <div className="holiday-snow" data-paused={!visible}>
      {flakes.map((style, index) => <i key={index} style={style} />)}
    </div>
  );
}

export function HolidayDecor({ snow, festive }) {
  return (
    <div className="holiday-decor" data-festive={festive} aria-hidden="true">
      {snow && <Snowfall />}
    </div>
  );
}
