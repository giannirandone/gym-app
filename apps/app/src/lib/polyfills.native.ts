import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';
import { randomUUID } from 'expo-crypto';
import { setIdGenerator } from '@gym/data';

setIdGenerator(randomUUID);
