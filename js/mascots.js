// The SlideSpot mascots, as pictures in data/mascots. Each has a cutout, and a scene with the ground and weather around them.
const MASCOTS = { rocky: [720, 635], silt: [720, 684], 'rocky-scene': [720, 621], 'silt-scene': [720, 719] }; // width and height in pixels
const mascot = (id, alt = '') => `<img src="data/mascots/${id}.webp" width="${MASCOTS[id][0]}" height="${MASCOTS[id][1]}" class="mascot" alt="${alt}">`;
