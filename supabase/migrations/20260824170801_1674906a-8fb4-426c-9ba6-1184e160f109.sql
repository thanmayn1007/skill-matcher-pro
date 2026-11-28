-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RESUMES
CREATE TABLE public.resumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  raw_text text,
  headline text,
  skills text[] NOT NULL DEFAULT '{}',
  years_experience numeric NOT NULL DEFAULT 0,
  seniority text,
  locations text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX resumes_user_idx ON public.resumes (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resumes TO authenticated;
GRANT ALL ON public.resumes TO service_role;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own resumes" ON public.resumes FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- JOBS (public catalogue)
CREATE TABLE public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  company text NOT NULL,
  location text NOT NULL,
  source text NOT NULL CHECK (source IN ('linkedin','naukri')),
  employment_type text NOT NULL DEFAULT 'Full-time',
  min_years numeric NOT NULL DEFAULT 0,
  max_years numeric NOT NULL DEFAULT 20,
  skills text[] NOT NULL DEFAULT '{}',
  salary text,
  description text,
  external_url text NOT NULL,
  posted_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.jobs TO anon, authenticated;
GRANT ALL ON public.jobs TO service_role;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "jobs are public" ON public.jobs FOR SELECT USING (true);

-- JOB MATCHES
CREATE TABLE public.job_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  score int NOT NULL DEFAULT 0,
  matched_skills text[] NOT NULL DEFAULT '{}',
  saved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, job_id)
);
CREATE INDEX job_matches_user_idx ON public.job_matches (user_id, score DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_matches TO authenticated;
GRANT ALL ON public.job_matches TO service_role;
ALTER TABLE public.job_matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own matches" ON public.job_matches FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notifications" ON public.notifications FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- SEED JOB CATALOGUE
INSERT INTO public.jobs (title, company, location, source, min_years, max_years, skills, salary, description, external_url, posted_at) VALUES
('Senior Frontend Engineer','Razorpay','Bengaluru, India','linkedin',4,8,ARRAY['react','typescript','javascript','redux','css'],'₹35–55 LPA','Own the merchant dashboard experience end to end with React and TypeScript.','https://www.linkedin.com/jobs/search/?keywords=Senior%20Frontend%20Engineer%20Razorpay', now() - interval '1 day'),
('React Developer','Zoho','Chennai, India','naukri',2,5,ARRAY['react','javascript','html','css','rest api'],'₹12–20 LPA','Build customer-facing product modules in the Zoho suite.','https://www.naukri.com/react-developer-jobs-in-chennai', now() - interval '2 day'),
('Full Stack Engineer','Freshworks','Hyderabad, India','linkedin',3,6,ARRAY['node.js','react','postgresql','typescript','aws'],'₹25–40 LPA','Full stack ownership across Node services and React apps.','https://www.linkedin.com/jobs/search/?keywords=Full%20Stack%20Engineer%20Freshworks', now() - interval '3 day'),
('Backend Engineer (Node.js)','Swiggy','Bengaluru, India','naukri',3,7,ARRAY['node.js','typescript','microservices','redis','kafka'],'₹28–45 LPA','Scale ordering and delivery microservices.','https://www.naukri.com/node-js-jobs-in-bangalore', now() - interval '1 day'),
('Python Backend Developer','Postman','Bengaluru, India','linkedin',2,5,ARRAY['python','django','postgresql','docker','rest api'],'₹20–32 LPA','Design APIs powering the Postman platform.','https://www.linkedin.com/jobs/search/?keywords=Python%20Backend%20Developer%20Postman', now() - interval '4 day'),
('Data Engineer','Flipkart','Bengaluru, India','naukri',3,6,ARRAY['python','sql','spark','airflow','aws'],'₹30–48 LPA','Build petabyte-scale data pipelines for commerce analytics.','https://www.naukri.com/data-engineer-jobs-in-bangalore', now() - interval '2 day'),
('Machine Learning Engineer','Meesho','Bengaluru, India','linkedin',2,6,ARRAY['python','machine learning','pytorch','sql','mlops'],'₹28–50 LPA','Ship recommendation and ranking models to production.','https://www.linkedin.com/jobs/search/?keywords=Machine%20Learning%20Engineer%20Meesho', now() - interval '5 day'),
('Data Analyst','Zomato','Gurugram, India','naukri',1,3,ARRAY['sql','excel','python','tableau','analytics'],'₹10–18 LPA','Turn restaurant and delivery data into decisions.','https://www.naukri.com/data-analyst-jobs-in-gurgaon', now() - interval '1 day'),
('DevOps Engineer','Zerodha','Bengaluru, India','linkedin',3,7,ARRAY['aws','kubernetes','docker','terraform','linux'],'₹25–42 LPA','Run low-latency trading infrastructure.','https://www.linkedin.com/jobs/search/?keywords=DevOps%20Engineer%20Zerodha', now() - interval '6 day'),
('Site Reliability Engineer','PhonePe','Bengaluru, India','naukri',4,8,ARRAY['kubernetes','aws','python','monitoring','linux'],'₹35–60 LPA','Keep payments infrastructure at five nines.','https://www.naukri.com/sre-jobs-in-bangalore', now() - interval '3 day'),
('Java Backend Developer','Infosys','Pune, India','naukri',2,5,ARRAY['java','spring boot','sql','microservices','rest api'],'₹8–16 LPA','Enterprise backend development for global clients.','https://www.naukri.com/java-developer-jobs-in-pune', now() - interval '2 day'),
('Senior Java Engineer','Goldman Sachs','Bengaluru, India','linkedin',5,10,ARRAY['java','spring boot','kafka','sql','microservices'],'₹40–70 LPA','Build core risk and trading platforms.','https://www.linkedin.com/jobs/search/?keywords=Senior%20Java%20Engineer%20Goldman%20Sachs', now() - interval '7 day'),
('Android Developer','Dream11','Mumbai, India','naukri',2,5,ARRAY['kotlin','android','java','rest api','jetpack compose'],'₹18–30 LPA','Ship features to millions of fantasy sports users.','https://www.naukri.com/android-developer-jobs-in-mumbai', now() - interval '1 day'),
('iOS Engineer','CRED','Bengaluru, India','linkedin',3,6,ARRAY['swift','ios','swiftui','rest api','xcode'],'₹30–50 LPA','Craft premium iOS experiences.','https://www.linkedin.com/jobs/search/?keywords=iOS%20Engineer%20CRED', now() - interval '4 day'),
('QA Automation Engineer','TCS','Chennai, India','naukri',2,6,ARRAY['selenium','java','testng','api testing','jenkins'],'₹7–14 LPA','Own regression automation for enterprise products.','https://www.naukri.com/qa-automation-jobs-in-chennai', now() - interval '5 day'),
('Product Designer','Groww','Bengaluru, India','linkedin',3,6,ARRAY['figma','ui design','ux research','prototyping','design systems'],'₹22–38 LPA','Design investing experiences for first-time investors.','https://www.linkedin.com/jobs/search/?keywords=Product%20Designer%20Groww', now() - interval '2 day'),
('UI/UX Designer','Paytm','Noida, India','naukri',1,4,ARRAY['figma','ui design','wireframing','adobe xd','prototyping'],'₹9–18 LPA','Design flows across payments and commerce.','https://www.naukri.com/ui-ux-designer-jobs-in-noida', now() - interval '3 day'),
('Product Manager','Razorpay','Bengaluru, India','linkedin',4,8,ARRAY['product management','analytics','sql','roadmap','stakeholder management'],'₹35–60 LPA','Own a payments product line end to end.','https://www.linkedin.com/jobs/search/?keywords=Product%20Manager%20Razorpay', now() - interval '1 day'),
('Associate Product Manager','Unacademy','Bengaluru, India','naukri',0,2,ARRAY['product management','analytics','sql','communication'],'₹12–20 LPA','Learn the craft on a high-growth learning platform.','https://www.naukri.com/associate-product-manager-jobs-in-bangalore', now() - interval '6 day'),
('Cloud Architect','Wipro','Hyderabad, India','naukri',7,12,ARRAY['aws','azure','kubernetes','terraform','solution architecture'],'₹35–55 LPA','Architect cloud migrations for enterprise clients.','https://www.naukri.com/cloud-architect-jobs-in-hyderabad', now() - interval '8 day'),
('Cybersecurity Analyst','HDFC Bank','Mumbai, India','linkedin',2,5,ARRAY['security','siem','incident response','networking','python'],'₹14–24 LPA','Monitor and respond to security incidents.','https://www.linkedin.com/jobs/search/?keywords=Cybersecurity%20Analyst%20HDFC', now() - interval '4 day'),
('Business Analyst','Accenture','Bengaluru, India','naukri',2,5,ARRAY['sql','excel','requirements gathering','power bi','communication'],'₹9–17 LPA','Bridge business needs and delivery teams.','https://www.naukri.com/business-analyst-jobs-in-bangalore', now() - interval '2 day'),
('Frontend Engineer (Junior)','Zepto','Bengaluru, India','naukri',0,2,ARRAY['javascript','react','html','css','git'],'₹8–15 LPA','Join a fast-moving quick commerce frontend team.','https://www.naukri.com/frontend-developer-jobs-in-bangalore', now() - interval '1 day'),
('Software Engineer I','Microsoft','Hyderabad, India','linkedin',0,3,ARRAY['c#','javascript','azure','data structures','sql'],'₹25–40 LPA','Start your career on cloud-scale products.','https://www.linkedin.com/jobs/search/?keywords=Software%20Engineer%20Microsoft%20Hyderabad', now() - interval '3 day'),
('Engineering Manager','Atlassian','Bengaluru, India','linkedin',8,14,ARRAY['leadership','java','system design','agile','hiring'],'₹70–110 LPA','Lead a platform engineering team.','https://www.linkedin.com/jobs/search/?keywords=Engineering%20Manager%20Atlassian', now() - interval '9 day'),
('Salesforce Developer','Cognizant','Pune, India','naukri',3,7,ARRAY['salesforce','apex','lightning','sql','javascript'],'₹12–22 LPA','Build and customise Salesforce solutions.','https://www.naukri.com/salesforce-developer-jobs-in-pune', now() - interval '5 day'),
('Digital Marketing Manager','Nykaa','Mumbai, India','naukri',3,6,ARRAY['seo','sem','google analytics','content marketing','performance marketing'],'₹15–25 LPA','Own paid and organic growth channels.','https://www.naukri.com/digital-marketing-manager-jobs-in-mumbai', now() - interval '2 day'),
('Content Writer','Byju''s','Bengaluru, India','linkedin',1,4,ARRAY['content writing','seo','editing','research','communication'],'₹6–12 LPA','Write learning content that converts.','https://www.linkedin.com/jobs/search/?keywords=Content%20Writer%20Bengaluru', now() - interval '6 day'),
('HR Business Partner','Deloitte','Gurugram, India','naukri',4,8,ARRAY['hr','talent management','stakeholder management','excel','communication'],'₹18–28 LPA','Partner with business leaders on people strategy.','https://www.naukri.com/hr-business-partner-jobs-in-gurgaon', now() - interval '4 day'),
('Finance Analyst','EY','Bengaluru, India','naukri',2,5,ARRAY['excel','financial modelling','sql','accounting','power bi'],'₹10–18 LPA','Support financial planning and analysis engagements.','https://www.naukri.com/financial-analyst-jobs-in-bangalore', now() - interval '3 day'),
('Solutions Architect (Remote)','GitLab','Remote, India','linkedin',6,12,ARRAY['devops','kubernetes','ci/cd','cloud','python'],'$90k–$130k','Help enterprises adopt DevOps at scale.','https://www.linkedin.com/jobs/search/?keywords=Solutions%20Architect%20GitLab%20Remote', now() - interval '7 day'),
('Golang Engineer','Hasura','Remote, India','linkedin',3,7,ARRAY['go','postgresql','graphql','docker','kubernetes'],'₹30–55 LPA','Work on the core GraphQL engine.','https://www.linkedin.com/jobs/search/?keywords=Golang%20Engineer%20Hasura', now() - interval '2 day'),
('.NET Developer','Capgemini','Pune, India','naukri',3,6,ARRAY['c#','.net','sql server','azure','rest api'],'₹10–20 LPA','Enterprise .NET application development.','https://www.naukri.com/dot-net-developer-jobs-in-pune', now() - interval '5 day'),
('Technical Support Engineer','Salesforce','Hyderabad, India','linkedin',1,4,ARRAY['troubleshooting','sql','customer support','apex','communication'],'₹12–20 LPA','Solve complex customer issues on the platform.','https://www.linkedin.com/jobs/search/?keywords=Technical%20Support%20Engineer%20Salesforce', now() - interval '4 day'),
('Data Scientist','Ola','Bengaluru, India','naukri',3,7,ARRAY['python','machine learning','statistics','sql','pandas'],'₹28–45 LPA','Model pricing, demand and supply.','https://www.naukri.com/data-scientist-jobs-in-bangalore', now() - interval '1 day'),
('Senior DevOps / Platform Engineer','Airtel','Gurugram, India','naukri',5,9,ARRAY['kubernetes','terraform','aws','ci/cd','linux'],'₹30–50 LPA','Build the internal developer platform.','https://www.naukri.com/devops-engineer-jobs-in-gurgaon', now() - interval '6 day');
