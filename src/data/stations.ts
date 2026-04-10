import { Station } from '../types';

export const STATIONS: Station[] = [
  {
    id: '1',
    name: 'BBC Radio 1',
    location: 'London',
    country: 'United Kingdom',
    coordinates: [-0.1276, 51.5074],
    streamUrl: 'https://stream.live.vc.bbc.co.uk/bbc_radio_one',
    genre: 'Pop, Rock',
    description: 'The UK\'s most popular station for new music and entertainment.'
  },
  {
    id: '2',
    name: 'KEXP 90.3 FM',
    location: 'Seattle',
    country: 'USA',
    coordinates: [-122.3321, 47.6062],
    streamUrl: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3',
    genre: 'Alternative, Indie',
    description: 'Where the music matters. Listener-supported radio from Seattle.'
  },
  {
    id: '3',
    name: 'FIP',
    location: 'Paris',
    country: 'France',
    coordinates: [2.3522, 48.8566],
    streamUrl: 'https://stream.radiofrance.fr/fip/fip.m3u8?id=radiofrance',
    genre: 'Eclectic, Jazz, World',
    description: 'The most eclectic radio station in the world.'
  },
  {
    id: '4',
    name: 'J-Wave 81.3 FM',
    location: 'Tokyo',
    country: 'Japan',
    coordinates: [139.6917, 35.6895],
    streamUrl: 'https://j-wave.stream.streamguys1.com/j-wave-mp3', // Note: J-Wave might need a proxy or specific URL, using a placeholder for now
    genre: 'J-Pop, Talk',
    description: 'Tokyo\'s leading FM radio station.'
  },
  {
    id: '5',
    name: 'Radio Mitre',
    location: 'Buenos Aires',
    country: 'Argentina',
    coordinates: [-58.3816, -34.6037],
    streamUrl: 'https://stream.radiomitre.com.ar/mitre.mp3',
    genre: 'News, Talk',
    description: 'One of the most influential radio stations in Argentina.'
  },
  {
    id: '6',
    name: 'Triple J',
    location: 'Sydney',
    country: 'Australia',
    coordinates: [151.2093, -33.8688],
    streamUrl: 'https://live-radio01.mediahubaustralia.com/2TJW/mp3/',
    genre: 'Alternative, Youth',
    description: 'Australia\'s national youth radio station.'
  },
  {
    id: '7',
    name: 'Radio 24',
    location: 'Milan',
    country: 'Italy',
    coordinates: [9.1900, 45.4642],
    streamUrl: 'https://shoutcast.radio24.it:8000/listen.mp3',
    genre: 'News, Business',
    description: 'Italy\'s first news and talk radio station.'
  }
];
