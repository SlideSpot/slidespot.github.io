// First sketches of the SlideSpot mascots, each in a 220 x 220 picture.
const MASCOTS = {
  // A boulder in a crooked hard hat, offended that gravity just pushed him onto a hiking trail.
  rocky: `<path d="M6 196Q60 182 112 190T214 184V212H6Z" fill="#e7e1db" stroke="none"/><path d="M6 196Q60 182 112 190T214 184"/><path d="M14 203H40M60 200H88M150 201H178" stroke-width="3" stroke-dasharray="9 8"/>
    <g fill="#fff"><path d="M192 190V138" stroke-width="6"/><path d="M172 124H206L216 134 206 144H172Z"/></g><path d="M182 134H202M196 128 203 134 196 140" stroke-width="3"/>
    <path d="M22 62 36 84M8 88 26 104M44 42 52 62" stroke="#d1107a" stroke-width="5"/>
    <path d="M78 176 74 198H60M124 178 130 198H144" stroke-width="6"/>
    <path d="M44 128 56 92 86 74 126 76 154 100 162 140 146 172 106 184 64 176Z" fill="#a89f99"/>
    <path d="M154 100 162 140 146 172 106 184 128 150 132 108Z" fill="#857b75" stroke="none"/><path d="M56 92 86 74 126 76 132 108 92 98Z" fill="#c9c2bc" stroke="none"/>
    <path d="M44 128 56 92 86 74 126 76 154 100 162 140 146 172 106 184 64 176Z"/><path d="M58 150 68 158 64 168M142 158 136 166M146 118 152 126" stroke-width="3"/>
    <g fill="#fff" stroke-width="4"><path d="M68 124A14 14 0 0 0 96 124Z"/><path d="M106 122A14 14 0 0 0 134 122Z"/></g><circle cx="87" cy="129" r="4.500" fill="#1f1a1b"/><circle cx="125" cy="127" r="4.500" fill="#1f1a1b"/>
    <path d="M62 116 98 124M104 121 136 108" stroke-width="6.500"/><path d="M84 158Q98 146 116 153" stroke-width="5"/>
    <g transform="rotate(-15 100 74)"><path d="M58 78Q58 34 102 34T146 78Z" fill="#ffd21f"/><path d="M46 78H160Q164 88 154 88H52Q42 88 46 78Z" fill="#ffd21f"/><path d="M92 35V60M112 35V60" stroke-width="4"/><path d="M68 66Q70 50 82 44" stroke="#fff" stroke-width="5"/></g>
    <path d="M48 138Q28 146 34 166" stroke-width="6"/><g transform="rotate(-10 40 172)"><path d="M20 146H62V200H20Z" fill="#8a1538"/><path d="M25 153H57V195H25Z" fill="#fff" stroke-width="3"/><path d="M33 141H49V151H33Z" fill="#c9ec3f" stroke-width="3.500"/><path d="M30 164 33 167 38 160M43 164H52M30 176 33 179 38 172M43 176H52M43 187H52M31 187H37" stroke-width="2.800"/></g><path d="M58 172H68" stroke-width="8"/>
    <path d="M158 134Q170 139 163 152L152 158" stroke-width="6"/>`,
  // A clod of mud with a tiny inside-out umbrella, tired of being washed down a perfectly good hillside.
  silt: `<path d="M4 168Q70 172 120 190T216 206V214H4Z" fill="#e7e1db" stroke="none"/><path d="M4 168Q70 172 120 190T216 206"/>
    <path d="M26 20 18 42M66 10 58 32M104 22 97 42M206 26 198 48M196 92 189 112M14 88 7 108M120 4 114 20" stroke="#6f8f98" stroke-width="4"/>
    <path d="M30 174Q16 176 8 186M36 186Q24 190 18 200" stroke="#7a4a38" stroke-width="6"/>
    <path d="M40 184Q24 170 34 150 24 126 46 114 50 90 76 90 92 74 112 88 138 86 142 110 164 122 156 146 170 168 150 186 160 200 138 200 124 208 110 198 92 210 78 198 56 204 40 184Z" fill="#a06a50"/>
    <path d="M142 110Q164 122 156 146 170 168 150 186 160 200 138 200 124 208 110 198 140 182 138 150 138 128 142 110Z" fill="#7a4a38" stroke="none"/><path d="M50 116Q56 98 76 98 92 84 108 94" stroke="#c99377" stroke-width="7"/>
    <path d="M40 184Q24 170 34 150 24 126 46 114 50 90 76 90 92 74 112 88 138 86 142 110 164 122 156 146 170 168 150 186 160 200 138 200 124 208 110 198 92 210 78 198 56 204 40 184Z"/>
    <path d="M52 168Q50 178 54 180T58 168M126 176Q124 188 129 190T133 176" stroke-width="3.500"/>
    <path d="M74 90Q66 78 72 70M74 84Q82 74 88 78" stroke="#587300" stroke-width="5"/>
    <g fill="#fff" stroke-width="4"><path d="M58 134A14 14 0 0 0 86 134Z"/><path d="M98 134A14 14 0 0 0 126 134Z"/></g><circle cx="74" cy="139" r="4.500" fill="#1f1a1b"/><circle cx="114" cy="139" r="4.500" fill="#1f1a1b"/>
    <path d="M56 133H88M96 133H128M58 120Q70 112 84 118M100 118Q114 112 126 120" stroke-width="5"/><path d="M76 168Q84 160 92 166T108 166" stroke-width="5"/><path d="M62 152Q66 155 72 154M110 154Q118 155 122 151" stroke-width="3"/>
    <path d="M152 138Q174 138 176 118" stroke-width="6"/><path d="M178 132 170 62" stroke-width="5"/><path d="M178 132Q180 142 188 138" stroke-width="5"/>
    <path d="M170 76Q142 72 132 38 146 48 152 36 162 48 168 34 178 46 188 30 192 44 208 32 202 68 170 76Z" fill="#d1107a"/><path d="M170 76Q154 62 152 36M170 76Q172 56 168 34M170 76Q188 58 188 30" stroke-width="3.500"/>`
};
const mascot = (id, alt = '') => `<svg viewBox="0 0 220 220" class="mascot" ${alt ? `role="img" aria-label="${alt}"` : 'aria-hidden="true"'}><g fill="none" stroke="#1f1a1b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${MASCOTS[id]}</g></svg>`;
