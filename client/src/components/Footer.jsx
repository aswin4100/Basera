import { Compass } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-slate-50">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 font-medium text-slate-700">
          <Compass className="h-4 w-4 text-rose-600" />
          <span>&copy; {new Date().getFullYear()} Basera. All rights reserved.</span>
        </div>
        <div className="flex items-center gap-6">
          <span className="cursor-default hover:text-slate-800">Privacy</span>
          <span className="cursor-default hover:text-slate-800">Terms</span>
          <span className="cursor-default hover:text-slate-800">Support</span>
        </div>
      </div>
    </footer>
  );
}
