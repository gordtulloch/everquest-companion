// Portraits shipped as app assets, for raid targets the wikis give no picture of.
// A target's own `image` in bosses.json wins over these.
import drusella from '../../assets/bosses/drusella.jpg'
import hoshkar from '../../assets/bosses/hoshkar.jpg'
import nexona from '../../assets/bosses/nexona.jpg'
import pharaDar from '../../assets/bosses/phara-dar.jpg'
import princeSelrach from '../../assets/bosses/prince-selrach.jpg'
import queenVelazul from '../../assets/bosses/queen-velazul.jpg'

/** Keyed by the roster's `name`. */
export const LOCAL_PORTRAITS: Readonly<Record<string, string | undefined>> = {
  'Queen Velazul Di`zok': queenVelazul,
  'Prince Selrach Di`zok': princeSelrach,
  'Lady-Regent Drusella': drusella,
  Hoshkar: hoshkar,
  Nexona: nexona,
  'Phara Dar': pharaDar
}
