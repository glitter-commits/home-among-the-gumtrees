// Home Among the Gums – shared loader setup (not part of upstream Three.js).
// 1. One shared DRACOLoader for every GLTFLoader, so Draco-compressed .glb files load in the
//    dev server, dist/, the portable single-file build (decoder embedded as GUMS_DRACO) and Node tests.
// 2. Asset progress events ('gums:loading' on window) driven by THREE.DefaultLoadingManager,
//    which the loading bar in main.ts listens to.
import { DefaultLoadingManager } from '../three.module.js';
import { DRACOLoader } from './DRACOLoader.js';

const LIBS = [ 'draco_wasm_wrapper.js', 'draco_decoder.wasm' ];

function decoderBase() {

	try {

		return new URL( '../libs/draco/gltf/', import.meta.url ).toString();

	} catch {

		return './vendor/libs/draco/gltf/'; // IIFE bundle: decoder is normally embedded instead.

	}

}

function base64Bytes( text ) {

	const binary = atob( text );
	const bytes = new Uint8Array( binary.length );
	for ( let i = 0; i < binary.length; i ++ ) bytes[ i ] = binary.charCodeAt( i );
	return bytes.buffer;

}

// Runs the Draco worker script on the calling thread. Used only where Web Workers are missing (Node tests).
class InlineWorker {

	constructor( body ) {

		this.onmessage = null;
		const reply = ( data ) => setTimeout( () => this.onmessage?.( { data } ), 0 );
		const scope = Object.assign( Object.create( globalThis ), { postMessage: reply, location: { href: 'blob:inline' } } );
		const run = new Function( 'self', 'postMessage', 'importScripts', 'process', 'require', 'let onmessage;\n' + body + '\n;return (data) => onmessage({ data });' );
		this._receive = run( scope, reply, () => {}, undefined, undefined ); // hide Node globals so the decoder takes its worker path

	}

	postMessage( data ) {

		const copy = structuredClone( data );
		setTimeout( () => this._receive( copy ), 0 );

	}

	terminate() {}

}

class GumsDRACOLoader extends DRACOLoader {

	_loadLibrary( url, responseType ) {

		const name = LIBS.find( ( lib ) => url.endsWith( lib ) );
		const embedded = name && globalThis.GUMS_DRACO?.[ name ];
		if ( embedded ) return Promise.resolve( responseType === 'arraybuffer' ? base64Bytes( embedded ) : embedded );

		const fs = globalThis.process?.getBuiltinModule?.( 'node:fs' );
		if ( fs && url.startsWith( 'file:' ) ) {

			const data = fs.readFileSync( new URL( url ) );
			return Promise.resolve( responseType === 'arraybuffer' ? data.buffer.slice( data.byteOffset, data.byteOffset + data.byteLength ) : data.toString( 'utf8' ) );

		}

		return super._loadLibrary( url, responseType );

	}

	_createWorker( url, body ) {

		return typeof Worker === 'function' ? new Worker( url ) : new InlineWorker( body );

	}

}

let shared = null;

export function sharedDracoLoader() {

	if ( ! shared ) {

		const base = decoderBase();
		shared = new GumsDRACOLoader().setDecoderPath( { js: base + LIBS[ 0 ], wasm: base + LIBS[ 1 ] } );
		if ( typeof Worker !== 'function' ) shared.setWorkerLimit( 1 );

	}

	return shared;

}

// ---- asset progress -------------------------------------------------------

function emit( detail ) {

	if ( typeof window === 'undefined' || typeof CustomEvent !== 'function' ) return;
	window.dispatchEvent( new CustomEvent( 'gums:loading', { detail } ) );

}

const isModel = ( url ) => /\.glb(?:$|[?#])/i.test( url ) || url.startsWith( 'data:model/gltf' );

function label( url ) {

	let name = url.startsWith( 'data:' ) ? Object.keys( globalThis.GUMS_ASSET_URLS || {} ).find( ( key ) => globalThis.GUMS_ASSET_URLS[ key ] === url ) : decodeURIComponent( url.split( /[?#]/ )[ 0 ].split( '/' ).pop() );
	if ( ! name ) return 'Unpacking 3D models';
	name = name.replace( /\.glb$/i, '' ).replace( /__.*$/, '' ).replace( /[_-]+/g, ' ' ).trim();
	return 'Loading ' + name;

}

// Counts whole models only (a .glb's textures and the Draco decoder are part of its item), so the
// bar moves steadily. A model ends after it is fully parsed and decoded.
if ( ! DefaultLoadingManager.__gumsProgress ) {

	DefaultLoadingManager.__gumsProgress = true;
	const manager = DefaultLoadingManager;
	const itemStart = manager.itemStart, itemEnd = manager.itemEnd;
	let started = 0, ended = 0;
	const pending = new Map(); // GLTFLoader and its FileLoader both register the same URL; count it once.
	manager.itemStart = function ( url ) {

		const depth = pending.get( url ) || 0;
		pending.set( url, depth + 1 );
		if ( isModel( url ) && depth === 0 ) {

			if ( started === ended ) started = ended = 0;
			started ++;
			emit( { phase: started === 1 ? 'start' : 'progress', loaded: ended, total: started, label: label( url ) } );

		}

		return itemStart.call( this, url );

	};

	manager.itemEnd = function ( url ) {

		const result = itemEnd.call( this, url );
		const depth = ( pending.get( url ) || 1 ) - 1;
		if ( depth > 0 ) pending.set( url, depth ); else pending.delete( url );
		if ( isModel( url ) && depth === 0 && started > ended ) {

			ended ++;
			emit( ended === started ? { phase: 'done', loaded: ended, total: started } : { phase: 'progress', loaded: ended, total: started, label: label( url ) } );

		}

		return result;

	};

}
