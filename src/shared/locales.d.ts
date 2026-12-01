declare module '*.yml' {
    interface Messages {
        readonly [key: string]: string | Messages
    }
    const messages: Messages
    export default messages
}
