// The home page's countdown, about a screen below the title: the key art's
// clock (Tessy.blend's, built in clockwork.ts) on a white plinth with the
// machines that feed it, and in front of it a block for every day still to
// go before the fest opens.

import * as THREE from 'three';
import { CLOCK_LAYOUT, createClockwork } from '../clockwork.ts';
import { assemble, pipes, vats } from '../factory.ts';
import { CELL, palette } from '../iso.ts';
import {
	BLOCKS_BACK,
	CLOCK,
	CLOCK_PORTRAIT,
	CLOCK_PLINTH,
	PIPE_GAP,
	PIPE_Z,
	STAND
} from './constants.ts';
import type { HomeStand } from './home-stand.ts';
import type { Kit } from './kit.ts';
import { heroShiftOf } from './portrait.ts';
import type { PageWorldOptions } from './types.ts';

export type HomeClock = ReturnType<typeof createHomeClock>;

const DAY_MS = 864e5;
/** Day blocks to a row. */
const DAYS_PER_ROW = 11;

export function createHomeClock(
	kit: Kit,
	options: PageWorldOptions,
	stand: HomeStand,
	wake: () => void
) {
	const CLOCK_POSITION = options.portrait ? CLOCK_PORTRAIT : CLOCK;

	if (!options.hero) return null;
	const { materials } = kit;
	const shift = heroShiftOf(options);
	// The plinth, as every exhibit has, so the clock and everything round it
	// stand on one clean surface rather than on bare floor. (On phones the
	// clock goes clockJ cells further along the floor than the stand; its feed
	// pipe from the stand's tank runs on to it.)
	const plinth = {
		...CLOCK_PLINTH,
		j0: CLOCK_PLINTH.j0 + shift.clockJ,
		j1: CLOCK_PLINTH.j1 + shift.clockJ
	};
	const area = new THREE.Group();
	area.position.y = -shift.clockJ * CELL;
	stand.group.add(area);
	stand.fix(plinth.i0, plinth.i1, plinth.j0, plinth.j1, 1, palette.white);

	// Behind the clock, a wall of cubes four high (above the top of the gear on
	// the shaft) takes the shaft's far end: the shaft is held by the grid, and
	// the wall shows round the gear's rim.
	const shaftI = Math.floor(
		(CLOCK_POSITION.x + CLOCK_LAYOUT.length + CLOCK_LAYOUT.shaftOut) / CELL
	);
	stand.fix(shaftI - 2, shaftI + 2, plinth.j0 - 2, plinth.j0 - 1, 4);

	// From the reference drawing, on the plinth's left: a tank the clock's front
	// pipes run into (on the line they turn along), the control panel behind
	// it, and the vats with foam in front. The gears and the shaft are the
	// clock's own.
	const TANK_X = CLOCK_POSITION.x - 18;
	const machine = (pieces: Parameters<typeof assemble>[0]) =>
		kit.solid(assemble(pieces), materials.kit, area);
	// machine(tank([TANK_X, CLOCK_POSITION.y - CLOCK_LAYOUT.pipeRun, CELL], 7.5, 13, palette.pink));
	// machine(panel([TANK_X, CLOCK_POSITION.y + 21, CELL]));
	machine(vats([CLOCK_POSITION.x - 12, CLOCK_POSITION.y - 34, CELL], 4, 2 * CELL));

	// Three pipes from the tank by the stand run along a causeway and into the
	// back of the clock: the machines feed it.
	const TANK_I = 22;
	const tankY = -CELL * (STAND.from + 2 + 0.5);
	// A low causeway, wide enough that the stacks beside it do not hide the run.
	stand.fix(TANK_I - 1, TANK_I, STAND.from + 4, plinth.j0 - 1, 1);
	const backY = CLOCK_POSITION.y + CLOCK_LAYOUT.depth;
	const pipeX = CELL * (TANK_I + 0.5);
	kit.solid(
		assemble(
			pipes(
				[
					[pipeX, tankY - 5 + shift.clockJ * CELL, PIPE_Z],
					[pipeX, backY + 2.5, PIPE_Z],
					[pipeX, backY + 2.5, CELL + 9],
					[pipeX, backY - 3, CELL + 9]
				],
				[PIPE_GAP, 0, 0]
			)
		),
		materials.pipe,
		area,
		{ edges: 0, cast: false }
	);

	const clockwork = createClockwork(
		{
			pink: materials.pink,
			aqua: materials.aqua,
			textOuter: materials.textOuter,
			textFront: materials.textFront,
			textPlain: materials.textOuterPlain,
			pipes: materials.pipe,
			lines: kit.lines,
			hull: kit.hull,
			track: kit.track
		},
		{
			origin: [CLOCK_POSITION.x, CLOCK_POSITION.y],
			target: options.countdownTo ?? Date.now(),
			reducedMotion: options.reducedMotion,
			pipeTo: TANK_X,
			shaftFrom: CLOCK_POSITION.y - BLOCKS_BACK + 3,
			shaftTo: -CELL * (plinth.j0 - shift.clockJ - 1.3)
		}
	);
	clockwork.group.position.z = CELL;
	area.add(clockwork.group);
	clockwork.ready.then(wake);

	const blocks = buildDayBlocks(kit, options, plinth.j1 - shift.clockJ);
	area.add(blocks);

	return {
		clockwork,
		/** The clock with its machines and blocks. */
		area,
		/** The day blocks alone. */
		blocks
	};
}

/**
 * The days still to go, a block each, on the plinth in front of the gear
 * train, eleven to a row, centred on the shaft, which runs up to them (it
 * stops short of the file's length for them: anything beside it looks, on
 * screen, as if the shaft runs into it). The one that goes next is pink and
 * sinks as its day runs out. `frontJ` is the plinth's front row of cells.
 */
function buildDayBlocks(kit: Kit, options: PageWorldOptions, frontJ: number) {
	const CLOCK_POSITION = options.portrait ? CLOCK_PORTRAIT : CLOCK;
	const ms = Math.max(0, (options.countdownTo ?? Date.now()) - Date.now());
	const days = Math.max(1, Math.ceil(ms / DAY_MS));
	/** How much of the last day has gone. */
	const spent = 1 - (ms / DAY_MS - (days - 1));
	const rows = Math.ceil(days / DAYS_PER_ROW);
	// From BLOCKS_BACK in front of the housing to the plinth's front edge.
	const pitch = Math.min(2.9, ((frontJ + 1) * CELL + CLOCK_POSITION.y - BLOCKS_BACK - 0.5) / rows);
	const left =
		CLOCK_POSITION.x +
		CLOCK_LAYOUT.length +
		CLOCK_LAYOUT.shaftOut -
		(pitch * Math.min(days, DAYS_PER_ROW)) / 2 -
		(options.portrait ? 10 : 0);
	const size = pitch * 0.82;
	const group = new THREE.Group();
	for (let n = 0; n < days; n++) {
		const last = n === days - 1;
		kit.box(
			[size, size, last ? size * (1 - 0.8 * spent) : size],
			[
				left + pitch * ((n % DAYS_PER_ROW) + 0.5),
				CLOCK_POSITION.y - BLOCKS_BACK - pitch * (Math.floor(n / DAYS_PER_ROW) + 0.5),
				CELL
			],
			last ? kit.materials.pink : kit.materials.white,
			group
		);
	}
	return group;
}
