import Learn from '../../components/Learn';
import { pageMetadata } from '../../utils/metadata';

export const metadata = pageMetadata({
    title: 'Image Guide',
    description: 'How image formats, compression, resolution, and metadata work, and which settings to choose.',
    path: '/learn',
});

export default function Page() {
    return <Learn />;
}
