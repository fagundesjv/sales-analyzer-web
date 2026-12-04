// The screens of the app on the public page. The web server lets browsers keep assets for an hour, so every new set of
// screenshots gets a new version here: otherwise a visitor who came before keeps seeing the old screen under the same name.
const VERSION = "20261203-rico";
export const shot = name => "/assets/lp/" + name + ".jpg?v=" + VERSION;
