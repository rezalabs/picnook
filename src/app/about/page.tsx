import About from '../../components/About';
import { pageMetadata } from '../../utils/metadata';

export const metadata = pageMetadata({
    title: 'Privacy',
    description: 'Picnook processes images on your device. What that means, what is stored, and how to check it yourself.',
    path: '/about',
});

export default function Page() {
    return <About />;
}
