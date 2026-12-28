import Icons from '../../components/tools/Icons';
import { pageMetadata, ToolSchema } from '../../utils/metadata';

const page = {
    title: 'Favicon Generator',
    description: 'Turn one logo into a complete favicon set: favicon.ico, PNG icons, a web manifest, and the HTML to paste.',
    path: '/favicon',
};

export const metadata = pageMetadata(page);

export default function Page() {
    return (
        <>
            <ToolSchema {...page} />
            <Icons />
        </>
    );
}
