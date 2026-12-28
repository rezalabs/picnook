import Home from '../components/Home';
import { pageMetadata } from '../utils/metadata';

export const metadata = pageMetadata({
    title: 'Fix Images Without Uploading Them',
    description: 'Compress, convert, resize, and clean images, or make website icons. Everything happens on your own device, for one picture or a whole folder.',
    path: '/',
});

export default function Page() {
    return <Home />;
}
