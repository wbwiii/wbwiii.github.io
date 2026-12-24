// Fills the search box (ctrl k). Edit the list in _data/search.yml.
const ninja = document.querySelector("ninja-keys");

ninja.data = [{
      id: "nav-home",
      title: "home",
      handler: () => {
        window.location.href = "/";
      },
    },{
      id: "nav-blog",
      title: "blog",
      handler: () => {
        window.location.href = "/blog/";
      },
    },{
      id: "nav-publications",
      title: "publications",
      handler: () => {
        window.location.href = "/publications/";
      },
    },{
      id: "nav-projects",
      title: "projects",
      handler: () => {
        window.location.href = "/projects/";
      },
    },{
      id: "nav-repos",
      title: "repos",
      handler: () => {
        window.location.href = "/repositories/";
      },
    },{
      id: "nav-cv",
      title: "cv",
      handler: () => {
        window.location.href = "/cv/";
      },
    },{
      id: "nav-photo-gallery",
      title: "photo gallery",
      handler: () => {
        window.location.href = "/photo_gallary/";
      },
    },];
