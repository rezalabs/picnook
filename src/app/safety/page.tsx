import Clean from '../../components/tools/Clean';
import { pageMetadata, ToolSchema } from '../../utils/metadata';

const page = {
    title: 'Remove Location and Hidden Data from Photos',
    description: 'See the GPS position, device, dates, and names stored in a photo, then remove them without losing quality.',
    path: '/safety',
};

export const metadata = pageMetadata(page);

export default function Page() {
    return (
        <>
            <ToolSchema {...page} />
            <Clean />
        </>
    );
}
