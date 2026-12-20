import {Header} from "@/components/header";
import {Footer} from "@/components/footer";
import {RegisterSchoolJourney} from "./register-school-journey";
export const metadata={title:"Register Your School | ElimuHost",description:"Start your school's website and .sc.ke registration with ElimuHost."};
export default function RegisterSchoolPage({searchParams}:{searchParams:Promise<{sector?:string;package?:string}>}){return <><Header/><main id="main-content"><RegisterSchoolJourney searchParams={searchParams}/></main><Footer/></>;}
