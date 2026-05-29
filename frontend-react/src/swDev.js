export default function swDev() {
    // Disable Service Worker in development to avoid aggressive caching
    if (process.env.NODE_ENV === 'development') {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistrations().then((registrations) => {
                for (let registration of registrations) {
                    registration.unregister();
                }
            });
        }
        return;
    }

    let swUrl = `${process.env.PUBLIC_URL}/sw.js`;
    navigator.serviceWorker.register(swUrl).then((response) => {
        console.warn("Service Worker Registered");
    }).catch((error) => {
        console.warn("Service Worker Registration Failed", error);
    });
}