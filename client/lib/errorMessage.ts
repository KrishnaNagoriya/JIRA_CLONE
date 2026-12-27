export function getErrorMessage(err: any, fallback: string): string {
    const data = err?.response?.data;

    if(typeof data === "string") {
        try {
            return JSON.parse(data).message || fallback;
        } catch {
            return data || fallback;
        }
    }
    return data?.message || err?.message || fallback;
}