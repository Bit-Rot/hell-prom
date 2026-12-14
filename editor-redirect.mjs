const editor = new URL('./editor.html',location.href);
editor.search = location.search;
editor.hash = location.hash;
location.replace(editor.href);
